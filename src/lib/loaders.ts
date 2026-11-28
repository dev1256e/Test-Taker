import { asc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { questions, sections, tests } from "@/db/schema";
import { uuid } from "./validators";
import { requireTutor } from "./permissions";

/** Loads a test with its ordered sections and questions (tutor-side; includes answers). */
export async function loadFullTest(testId: string) {
  await requireTutor();
  if (!uuid.safeParse(testId).success) notFound();
  const [test] = await db.select().from(tests).where(eq(tests.id, testId));
  if (!test) notFound();
  const secs = await db.select().from(sections).where(eq(sections.testId, testId)).orderBy(asc(sections.order));
  const qs = secs.length
    ? await db
        .select()
        .from(questions)
        .where(inArray(questions.sectionId, secs.map((s) => s.id)))
        .orderBy(asc(questions.order))
    : [];
  return {
    test,
    sections: secs.map((s) => ({ ...s, questions: qs.filter((q) => q.sectionId === s.id) })),
    questions: qs,
  };
}
