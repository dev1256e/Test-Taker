import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, questions, sections, testAssignments, tests } from "@/db/schema";
import { syncAttemptsByIds } from "./attempt-engine";

/** Published tests assigned to a student, with their attempt (if any). */
export async function listStudentTests(studentId: string) {
  // Lazily finalize this student's expired attempts first.
  const mine = await db
    .select({ id: attempts.id, deadlineAt: attempts.deadlineAt })
    .from(attempts)
    .where(and(eq(attempts.studentId, studentId), eq(attempts.status, "IN_PROGRESS")));
  const now = new Date();
  await syncAttemptsByIds(mine.filter((m) => m.deadlineAt <= now).map((m) => m.id));

  const rows = await db
    .select({ test: tests, attempt: attempts })
    .from(testAssignments)
    .innerJoin(tests, eq(testAssignments.testId, tests.id))
    .leftJoin(attempts, and(eq(attempts.testId, tests.id), eq(attempts.studentId, studentId)))
    .where(and(eq(testAssignments.studentId, studentId), eq(tests.status, "PUBLISHED")))
    .orderBy(desc(tests.windowStart));

  const testIds = rows.map((r) => r.test.id);
  const totals = testIds.length
    ? await db
        .select({
          testId: sections.testId,
          marks: sql<number>`coalesce(sum(${questions.marks}), 0)`,
          count: sql<number>`count(${questions.id})::int`,
          sectionCount: sql<number>`count(distinct ${sections.id})::int`,
          mcqCount: sql<number>`count(${questions.id}) filter (where ${questions.type} = 'MCQ')::int`,
          dsaCount: sql<number>`count(${questions.id}) filter (where ${questions.type} = 'DSA')::int`,
        })
        .from(sections)
        .leftJoin(questions, eq(questions.sectionId, sections.id))
        .where(inArray(sections.testId, testIds))
        .groupBy(sections.testId)
    : [];
  const byTest = new Map(totals.map((t) => [t.testId, t]));
  return rows.map((r) => ({
    ...r,
    totalMarks: Number(byTest.get(r.test.id)?.marks ?? 0),
    questionCount: Number(byTest.get(r.test.id)?.count ?? 0),
    sectionCount: Number(byTest.get(r.test.id)?.sectionCount ?? 0),
    hasMcq: Number(byTest.get(r.test.id)?.mcqCount ?? 0) > 0,
    hasDsa: Number(byTest.get(r.test.id)?.dsaCount ?? 0) > 0,
  }));
}
