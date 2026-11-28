"use server";

import { and, eq, inArray, notInArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { attempts, testAssignments, tests, users } from "@/db/schema";
import { requireTutor } from "@/lib/permissions";
import { uuid } from "@/lib/validators";
import type { ActionResult } from "./tests";

/**
 * Replaces the set of students assigned to a test.
 * Students who already started the test stay assigned so their results are kept.
 */
export async function setAssignments(testId: string, studentIds: string[]): Promise<ActionResult & { kept?: number }> {
  await requireTutor();
  const parsed = z.object({ testId: uuid, studentIds: z.array(uuid).max(5000) }).safeParse({ testId, studentIds });
  if (!parsed.success) return { ok: false, error: "Invalid selection" };

  const [test] = await db.select({ id: tests.id }).from(tests).where(eq(tests.id, testId));
  if (!test) return { ok: false, error: "Test not found" };

  // Only real students can be assigned.
  const valid = studentIds.length
    ? await db
        .select({ id: users.id })
        .from(users)
        .where(and(inArray(users.id, studentIds), eq(users.role, "STUDENT")))
    : [];
  const wanted = valid.map((v) => v.id);

  const started = await db.select({ studentId: attempts.studentId }).from(attempts).where(eq(attempts.testId, testId));
  const keep = new Set([...wanted, ...started.map((s) => s.studentId)]);
  const keepIds = Array.from(keep);

  if (keepIds.length) {
    await db
      .delete(testAssignments)
      .where(and(eq(testAssignments.testId, testId), notInArray(testAssignments.studentId, keepIds)));
    await db
      .insert(testAssignments)
      .values(keepIds.map((studentId) => ({ testId, studentId })))
      .onConflictDoNothing();
  } else {
    await db.delete(testAssignments).where(eq(testAssignments.testId, testId));
  }

  revalidatePath(`/tutor/tests/${testId}`, "layout");
  revalidatePath("/student", "layout");
  const keptAnyway = started.filter((s) => !wanted.includes(s.studentId)).length;
  return { ok: true, kept: keptAnyway };
}
