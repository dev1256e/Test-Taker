"use server";

import { and, asc, eq, max, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { attempts, questions, sections, tests } from "@/db/schema";
import { requireTutor } from "@/lib/permissions";
import { firstError, questionInput, sectionInput, testInput, uuid } from "@/lib/validators";
import { isTestEditable, publishProblems } from "@/lib/test-validation";
import { getTestQuestions } from "@/lib/attempt-engine";
import { newId } from "@/lib/utils";
import { allowsType } from "@/lib/test-shape";

export type ActionResult = { ok: true } | { ok: false; error: string };

async function loadEditableTest(testId: string) {
  uuid.parse(testId);
  const [test] = await db.select().from(tests).where(eq(tests.id, testId));
  if (!test) throw new Error("Test not found");
  if (!isTestEditable(test)) throw new Error("This test has already opened, so it can't be edited.");
  return test;
}

async function testIdForSection(sectionId: string) {
  uuid.parse(sectionId);
  const [s] = await db.select({ testId: sections.testId }).from(sections).where(eq(sections.id, sectionId));
  if (!s) throw new Error("Section not found");
  return s.testId;
}

async function sectionForQuestion(questionId: string) {
  uuid.parse(questionId);
  const [q] = await db
    .select({ sectionId: questions.sectionId, testId: sections.testId, order: questions.order })
    .from(questions)
    .innerJoin(sections, eq(questions.sectionId, sections.id))
    .where(eq(questions.id, questionId));
  if (!q) throw new Error("Question not found");
  return q;
}

async function touch(testId: string) {
  await db.update(tests).set({ updatedAt: new Date() }).where(eq(tests.id, testId));
  revalidatePath(`/tutor/tests/${testId}`, "layout");
  revalidatePath("/tutor", "layout");
}

function wrap<T extends unknown[]>(fn: (...args: T) => Promise<void>) {
  return async (...args: T): Promise<ActionResult> => {
    try {
      await fn(...args);
      return { ok: true };
    } catch (e) {
      if (e && typeof e === "object" && "issues" in e) return { ok: false, error: firstError(e as never) };
      return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
    }
  };
}

// ---------- Tests ----------

export async function createTest(input: unknown): Promise<ActionResult> {
  await requireTutor();
  const parsed = testInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const [test] = await db.insert(tests).values(parsed.data).returning({ id: tests.id });
  await db.insert(sections).values({ testId: test.id, title: "Section 1", order: 0, durationMinutes: null });
  revalidatePath("/tutor", "layout");
  redirect(`/tutor/tests/${test.id}/edit`);
}

export async function updateTest(testId: string, input: unknown): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    const test = await loadEditableTest(testId);
    const data = testInput.parse(input);
    if (data.testType !== test.testType && data.testType !== "MIXED") {
      // Can't switch to "MCQ only" while coding questions exist (and vice versa).
      const qs = await getTestQuestions(testId);
      const conflicting = qs.filter((q) => !allowsType(data.testType, q.type)).length;
      if (conflicting) {
        const what = data.testType === "MCQ" ? "coding" : "MCQ";
        throw new Error(`Remove the ${conflicting} ${what} question${conflicting === 1 ? "" : "s"} before changing the test type.`);
      }
    }
    await db.update(tests).set({ ...data, updatedAt: new Date() }).where(eq(tests.id, test.id));
    await touch(test.id);
  })();
}

export async function deleteTest(testId: string): Promise<ActionResult> {
  await requireTutor();
  uuid.parse(testId);
  await db.delete(tests).where(eq(tests.id, testId));
  revalidatePath("/tutor", "layout");
  redirect("/tutor/tests");
}

export async function publishTest(testId: string): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    const test = await loadEditableTest(testId);
    const secs = await db.select().from(sections).where(eq(sections.testId, testId)).orderBy(asc(sections.order));
    const qs = await getTestQuestions(testId);
    const problems = publishProblems(test, secs, qs);
    if (problems.length) throw new Error(problems[0]);
    await db.update(tests).set({ status: "PUBLISHED", updatedAt: new Date() }).where(eq(tests.id, testId));
    await touch(testId);
    revalidatePath("/student", "layout");
  })();
}

export async function unpublishTest(testId: string): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    uuid.parse(testId);
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(attempts)
      .where(eq(attempts.testId, testId));
    if (n > 0) throw new Error("Students have already started this test, so it can't be moved back to draft.");
    await db.update(tests).set({ status: "DRAFT", updatedAt: new Date() }).where(eq(tests.id, testId));
    await touch(testId);
    revalidatePath("/student", "layout");
  })();
}

export async function setResultsPublished(testId: string, published: boolean): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    uuid.parse(testId);
    await db.update(tests).set({ resultsPublished: published, updatedAt: new Date() }).where(eq(tests.id, testId));
    await touch(testId);
    revalidatePath("/student", "layout");
  })();
}

// ---------- Sections ----------

export async function addSection(testId: string): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    await loadEditableTest(testId);
    const [{ m }] = await db.select({ m: max(sections.order) }).from(sections).where(eq(sections.testId, testId));
    const order = (m ?? -1) + 1;
    await db.insert(sections).values({ testId, title: `Section ${order + 1}`, order, durationMinutes: null });
    await touch(testId);
  })();
}

export async function updateSection(sectionId: string, input: unknown): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    const testId = await testIdForSection(sectionId);
    await loadEditableTest(testId);
    const data = sectionInput.parse(input);
    await db.update(sections).set(data).where(eq(sections.id, sectionId));
    await touch(testId);
  })();
}

export async function deleteSection(sectionId: string): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    const testId = await testIdForSection(sectionId);
    await loadEditableTest(testId);
    await db.delete(sections).where(eq(sections.id, sectionId));
    await renumberSections(testId);
    await touch(testId);
  })();
}

/** Writes a new order for sections/questions in one round trip (one transaction). */
async function writeOrder(kind: "sections" | "questions", ids: string[]) {
  if (!ids.length) return;
  const stmts = ids.map((id, k) =>
    kind === "sections"
      ? db.update(sections).set({ order: k }).where(eq(sections.id, id))
      : db.update(questions).set({ order: k }).where(eq(questions.id, id)),
  );
  await db.batch(stmts as unknown as Parameters<typeof db.batch>[0]);
}

async function renumberSections(testId: string) {
  const secs = await db.select({ id: sections.id }).from(sections).where(eq(sections.testId, testId)).orderBy(asc(sections.order));
  await writeOrder("sections", secs.map((s) => s.id));
}

export async function moveSection(sectionId: string, dir: -1 | 1): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    const testId = await testIdForSection(sectionId);
    await loadEditableTest(testId);
    const secs = await db.select({ id: sections.id }).from(sections).where(eq(sections.testId, testId)).orderBy(asc(sections.order));
    const i = secs.findIndex((s) => s.id === sectionId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= secs.length) return;
    [secs[i], secs[j]] = [secs[j], secs[i]];
    await writeOrder("sections", secs.map((s) => s.id));
    await touch(testId);
  })();
}

// ---------- Questions ----------

export async function addQuestion(sectionId: string, type: "MCQ" | "DSA"): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    const testId = await testIdForSection(sectionId);
    const test = await loadEditableTest(testId);
    if (!allowsType(test.testType, type))
      throw new Error(test.testType === "MCQ" ? "This is an MCQ-only test." : "This is a coding-only test.");
    const [{ m }] = await db.select({ m: max(questions.order) }).from(questions).where(eq(questions.sectionId, sectionId));
    const order = (m ?? -1) + 1;
    if (type === "MCQ") {
      await db.insert(questions).values({
        sectionId,
        order,
        type,
        marks: 1,
        options: [
          { id: newId(), text: "" },
          { id: newId(), text: "" },
          { id: newId(), text: "" },
          { id: newId(), text: "" },
        ],
      });
    } else {
      await db.insert(questions).values({ sectionId, order, type, marks: 10, examples: [{ input: "", output: "" }] });
    }
    await touch(testId);
  })();
}

export async function updateQuestion(questionId: string, input: unknown): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    const { testId } = await sectionForQuestion(questionId);
    await loadEditableTest(testId);
    const data = questionInput.parse(input);
    if (data.type === "MCQ") {
      const optionIds = new Set(data.options.map((o) => o.id));
      await db
        .update(questions)
        .set({
          prompt: data.prompt,
          marks: data.marks,
          negativeMarks: data.negativeMarks,
          multiSelect: data.multiSelect,
          options: data.options,
          correctOptionIds: data.correctOptionIds.filter((id) => optionIds.has(id)),
        })
        .where(and(eq(questions.id, questionId), eq(questions.type, "MCQ")));
    } else {
      await db
        .update(questions)
        .set({
          title: data.title,
          prompt: data.prompt,
          marks: data.marks,
          negativeMarks: 0,
          constraints: data.constraints,
          examples: data.examples,
          starterCode: data.starterCode,
        })
        .where(and(eq(questions.id, questionId), eq(questions.type, "DSA")));
    }
    await touch(testId);
  })();
}

export async function deleteQuestion(questionId: string): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    const { testId, sectionId } = await sectionForQuestion(questionId);
    await loadEditableTest(testId);
    await db.delete(questions).where(eq(questions.id, questionId));
    const rest = await db.select({ id: questions.id }).from(questions).where(eq(questions.sectionId, sectionId)).orderBy(asc(questions.order));
    await writeOrder("questions", rest.map((q) => q.id));
    await touch(testId);
  })();
}

export async function moveQuestion(questionId: string, dir: -1 | 1): Promise<ActionResult> {
  await requireTutor();
  return wrap(async () => {
    const { testId, sectionId } = await sectionForQuestion(questionId);
    await loadEditableTest(testId);
    const qs = await db.select({ id: questions.id }).from(questions).where(eq(questions.sectionId, sectionId)).orderBy(asc(questions.order));
    const i = qs.findIndex((q) => q.id === questionId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= qs.length) return;
    [qs[i], qs[j]] = [qs[j], qs[i]];
    await writeOrder("questions", qs.map((q) => q.id));
    await touch(testId);
  })();
}
