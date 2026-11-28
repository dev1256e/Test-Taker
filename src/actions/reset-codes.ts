"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireTutor } from "@/lib/permissions";
import { generateResetCode, hashResetCode, RESET_CODE_TTL_MINUTES } from "@/lib/password";
import { uuid } from "@/lib/validators";

/**
 * Tutor creates a one-time password-reset code for a student.
 * The plain code is returned once (to show the tutor) and only its hash is stored.
 * Creating a new code replaces any earlier one.
 */
export async function createResetCode(
  studentId: string,
): Promise<{ ok: true; code: string; expiresAt: string; email: string } | { ok: false; error: string }> {
  await requireTutor();
  if (!uuid.safeParse(studentId).success) return { ok: false, error: "Invalid student" };

  const code = generateResetCode();
  const expiresAt = new Date(Date.now() + RESET_CODE_TTL_MINUTES * 60_000);
  const updated = await db
    .update(users)
    .set({ resetCodeHash: hashResetCode(code), resetCodeExpiresAt: expiresAt, resetCodeAttempts: 0 })
    .where(and(eq(users.id, studentId), eq(users.role, "STUDENT")))
    .returning({ email: users.email });
  if (updated.length === 0) return { ok: false, error: "Student not found" };

  revalidatePath("/tutor/students");
  return { ok: true, code, expiresAt: expiresAt.toISOString(), email: updated[0].email };
}

/** Cancels an outstanding reset code. */
export async function cancelResetCode(studentId: string): Promise<{ ok: boolean; error?: string }> {
  await requireTutor();
  if (!uuid.safeParse(studentId).success) return { ok: false, error: "Invalid student" };
  await db
    .update(users)
    .set({ resetCodeHash: null, resetCodeExpiresAt: null, resetCodeAttempts: 0 })
    .where(and(eq(users.id, studentId), eq(users.role, "STUDENT")));
  revalidatePath("/tutor/students");
  return { ok: true };
}

/** Lets a locked-out student try again straight away. */
export async function unlockStudent(studentId: string): Promise<{ ok: boolean; error?: string }> {
  await requireTutor();
  if (!uuid.safeParse(studentId).success) return { ok: false, error: "Invalid student" };
  await db
    .update(users)
    .set({ failedLogins: 0, lockedUntil: null })
    .where(and(eq(users.id, studentId), eq(users.role, "STUDENT")));
  revalidatePath("/tutor/students");
  return { ok: true };
}
