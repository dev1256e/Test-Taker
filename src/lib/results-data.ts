import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { attempts, publicUserColumns, sectionAttempts, sections, testAssignments, users } from "@/db/schema";
import { syncAttemptsForTest } from "./attempt-engine";

/** One row per assigned student for a test, with attempt + live progress. */
export async function loadResultsRows(testId: string) {
  await syncAttemptsForTest(testId);

  const [rows, secs] = await Promise.all([
    db
      .select({ student: publicUserColumns, attempt: attempts })
      .from(testAssignments)
      .innerJoin(users, eq(testAssignments.studentId, users.id))
      .leftJoin(attempts, and(eq(attempts.testId, testId), eq(attempts.studentId, users.id)))
      .where(eq(testAssignments.testId, testId))
      .orderBy(asc(users.name), asc(users.email)),
    db.select().from(sections).where(eq(sections.testId, testId)).orderBy(asc(sections.order)),
  ]);
  const liveIds = rows.filter((r) => r.attempt?.status === "IN_PROGRESS").map((r) => r.attempt!.id);
  const sas = liveIds.length
    ? await db.select().from(sectionAttempts).where(inArray(sectionAttempts.attemptId, liveIds))
    : [];

  return {
    sections: secs,
    rows: rows.map((r) => {
      let live: { sectionTitle: string; sectionIndex: number; sectionDeadline: Date | null } | null = null;
      if (r.attempt?.status === "IN_PROGRESS") {
        const sec = secs[r.attempt.currentSectionIndex];
        const sa = sec ? sas.find((x) => x.attemptId === r.attempt!.id && x.sectionId === sec.id) : undefined;
        live = {
          sectionTitle: sec?.title ?? "",
          sectionIndex: r.attempt.currentSectionIndex,
          sectionDeadline: sa?.deadlineAt ?? null,
        };
      }
      return { ...r, live };
    }),
  };
}
