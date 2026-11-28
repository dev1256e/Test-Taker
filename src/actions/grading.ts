"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { answers, attempts, questions, sections } from "@/db/schema";
import { requireTutor } from "@/lib/permissions";
import { firstError, gradeInput, uuid } from "@/lib/validators";
import { recomputeTotals, syncAttempt } from "@/lib/attempt-engine";
import type { ActionResult } from "./tests";

export async function saveDsaMarks(
  attemptId: string,
  questionId: string,
  input: { marks: number | string; feedback: string },
): Promise<ActionResult> {
  await requireTutor();
  if (!uuid.safeParse(attemptId).success || !uuid.safeParse(questionId).success)
    return { ok: false, error: "Invalid id" };
  const parsed = gradeInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const attempt = await syncAttempt(attemptId);
  if (!attempt) return { ok: false, error: "Attempt not found" };
  if (attempt.status === "IN_PROGRESS") return { ok: false, error: "The student is still taking this test." };

  const [q] = await db
    .select({ id: questions.id, type: questions.type, marks: questions.marks, testId: sections.testId })
    .from(questions)
    .innerJoin(sections, eq(questions.sectionId, sections.id))
    .where(eq(questions.id, questionId));
  if (!q || q.testId !== attempt.testId || q.type !== "DSA") return { ok: false, error: "Question not found" };
  if (parsed.data.marks > q.marks) return { ok: false, error: `Marks can't exceed ${q.marks}.` };

  await db
    .insert(answers)
    .values({ attemptId, questionId, tutorMarks: parsed.data.marks, tutorFeedback: parsed.data.feedback })
    .onConflictDoUpdate({
      target: [answers.attemptId, answers.questionId],
      set: { tutorMarks: parsed.data.marks, tutorFeedback: parsed.data.feedback },
    });
  await recomputeTotals(attemptId);

  revalidatePath(`/tutor/attempts/${attemptId}`);
  revalidatePath(`/tutor/tests/${attempt.testId}/results`);
  return { ok: true };
}

/** Clears a DSA grade (back to "needs grading"). */
export async function clearDsaMarks(attemptId: string, questionId: string): Promise<ActionResult> {
  await requireTutor();
  if (!uuid.safeParse(attemptId).success || !uuid.safeParse(questionId).success)
    return { ok: false, error: "Invalid id" };
  const [attempt] = await db.select().from(attempts).where(eq(attempts.id, attemptId));
  if (!attempt) return { ok: false, error: "Attempt not found" };
  await db
    .update(answers)
    .set({ tutorMarks: null })
    .where(and(eq(answers.attemptId, attemptId), eq(answers.questionId, questionId)));
  await recomputeTotals(attemptId);
  revalidatePath(`/tutor/attempts/${attemptId}`);
  revalidatePath(`/tutor/tests/${attempt.testId}/results`);
  return { ok: true };
}
