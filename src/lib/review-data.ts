import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { answers, proctorEvents, publicUserColumns, sectionAttempts, tests, users } from "@/db/schema";
import { getOrderedSections, getTestQuestions, syncAttempt } from "./attempt-engine";

/** Everything needed to review one attempt (tutor grading / student result). */
export async function loadAttemptReview(attemptId: string) {
  const attempt = await syncAttempt(attemptId);
  if (!attempt) return null;
  // All independent reads in one parallel round trip.
  const [[test], [student], secs, qs, ans, sas, events] = await Promise.all([
    db.select().from(tests).where(eq(tests.id, attempt.testId)),
    db.select(publicUserColumns).from(users).where(eq(users.id, attempt.studentId)),
    getOrderedSections(attempt.testId),
    getTestQuestions(attempt.testId),
    db.select().from(answers).where(eq(answers.attemptId, attemptId)),
    db.select().from(sectionAttempts).where(eq(sectionAttempts.attemptId, attemptId)),
    db.select().from(proctorEvents).where(eq(proctorEvents.attemptId, attemptId)).orderBy(asc(proctorEvents.at)),
  ]);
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
