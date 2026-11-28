import { and, desc, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, testAssignments, tests } from "@/db/schema";
import { syncAttemptsByIds } from "./attempt-engine";

/** Finalizes any in-progress attempts whose deadline has passed (lazy auto-submit). */
export async function sweepExpiredAttempts() {
  const expired = await db
    .select({ id: attempts.id })
    .from(attempts)
    .where(and(eq(attempts.status, "IN_PROGRESS"), lt(attempts.deadlineAt, new Date())));
  await syncAttemptsByIds(expired.map((e) => e.id));
}

/** All tests with assignment/attempt counts. */
export async function listTestsWithStats() {
  const assigned = db
    .select({ testId: testAssignments.testId, n: sql<number>`count(*)::int`.as("assigned_n") })
    .from(testAssignments)
    .groupBy(testAssignments.testId)
    .as("a");
  const att = db
    .select({
      testId: attempts.testId,
      started: sql<number>`count(*)::int`.as("started_n"),
      finished: sql<number>`count(*) filter (where ${attempts.status} <> 'IN_PROGRESS')::int`.as("finished_n"),
      inProgress: sql<number>`count(*) filter (where ${attempts.status} = 'IN_PROGRESS')::int`.as("inprog_n"),
      needsGrading: sql<number>`count(*) filter (where ${attempts.status} <> 'IN_PROGRESS' and not ${attempts.gradingComplete})::int`.as("ng_n"),
    })
    .from(attempts)
    .groupBy(attempts.testId)
    .as("t");

  const rows = await db
    .select({
      test: tests,
      assigned: sql<number>`coalesce(${assigned.n}, 0)`,
      started: sql<number>`coalesce(${att.started}, 0)`,
      finished: sql<number>`coalesce(${att.finished}, 0)`,
      inProgress: sql<number>`coalesce(${att.inProgress}, 0)`,
      needsGrading: sql<number>`coalesce(${att.needsGrading}, 0)`,
    })
    .from(tests)
    .leftJoin(assigned, eq(assigned.testId, tests.id))
    .leftJoin(att, eq(att.testId, tests.id))
    .orderBy(desc(tests.windowStart));
  return rows.map((r) => ({
    ...r,
    assigned: Number(r.assigned),
    started: Number(r.started),
    finished: Number(r.finished),
    inProgress: Number(r.inProgress),
    needsGrading: Number(r.needsGrading),
  }));
}
