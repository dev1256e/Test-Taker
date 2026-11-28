import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { answers, attempts, proctorEvents, publicUserColumns, questions, sectionAttempts, sections, tests, users } from "@/db/schema";
import { syncAttempt } from "./attempt-engine";

/** Everything needed to review one attempt (tutor grading / student result). */
export async function loadAttemptReview(attemptId: string) {
  const attempt = await syncAttempt(attemptId);
  if (!attempt) return null;
  const [test] = await db.select().from(tests).where(eq(tests.id, attempt.testId));
  const [student] = await db.select(publicUserColumns).from(users).where(eq(users.id, attempt.studentId));
  const secs = await db.select().from(sections).where(eq(sections.testId, attempt.testId)).orderBy(asc(sections.order));
  const qs = secs.length
    ? await db
        .select()
        .from(questions)
        .where(inArray(questions.sectionId, secs.map((s) => s.id)))
        .orderBy(asc(questions.order))
    : [];
  const ans = await db.select().from(answers).where(eq(answers.attemptId, attemptId));
  const sas = await db.select().from(sectionAttempts).where(eq(sectionAttempts.attemptId, attemptId));
  const events = await db
    .select()
    .from(proctorEvents)
    .where(and(eq(proctorEvents.attemptId, attemptId)))
    .orderBy(asc(proctorEvents.at));
  const ansByQ = new Map(ans.map((a) => [a.questionId, a]));
  return {
    attempt,
    test,
    student,
    events,
    sections: secs.map((s) => ({
      ...s,
      sectionAttempt: sas.find((x) => x.sectionId === s.id) ?? null,
      questions: qs
        .filter((q) => q.sectionId === s.id)
        .map((q) => ({ question: q, answer: ansByQ.get(q.id) ?? null })),
    })),
    totalMarks: qs.reduce((s, q) => s + q.marks, 0),
  };
}

export type AttemptReviewData = NonNullable<Awaited<ReturnType<typeof loadAttemptReview>>>;
