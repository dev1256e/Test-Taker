"use server";

import { and, eq, sql } from "drizzle-orm";
import { AuthError, CredentialsSignin } from "next-auth";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { roleForEmail, signIn, signOut } from "@/auth";
import { hashPassword, RESET_CODE_MAX_ATTEMPTS, resetCodeMatches } from "@/lib/password";
import { firstError, loginInput, resetInput, signupInput } from "@/lib/validators";
import { clientIp, LIMITS, rateLimit } from "@/lib/rate-limit";

export type FormState = { error?: string; values?: Record<string, string> } | undefined;

function field(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
}

async function signInOrError(email: string, password: string): Promise<FormState> {
  try {
    await signIn("credentials", { email, password, redirectTo: "/" });
  } catch (e) {
    if (e instanceof AuthError) {
      const code = e instanceof CredentialsSignin ? e.code : "";
      if (code === "locked")
        return { error: "Too many wrong attempts. This account is locked for 15 minutes.", values: { email } };
      if (code === "rate_limited")
        return { error: "Too many sign-in attempts from this network. Please wait a few minutes.", values: { email } };
      return { error: "Incorrect email or password.", values: { email } };
    }
    throw e; // includes the NEXT_REDIRECT that sends the user home on success
  }
}

export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = loginInput.safeParse({ email: field(form, "email"), password: field(form, "password") });
  if (!parsed.success) return { error: firstError(parsed.error), values: { email: field(form, "email") } };
  return signInOrError(parsed.data.email, parsed.data.password);
}

export async function signupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const values = { name: field(form, "name"), email: field(form, "email") };
  const parsed = signupInput.safeParse({
    ...values,
    password: field(form, "password"),
    confirm: field(form, "confirm"),
  });
  if (!parsed.success) return { error: firstError(parsed.error), values };
  const { name, email, password } = parsed.data;
  if (!(await rateLimit(`signup:${await clientIp()}`, LIMITS.signupPerIp.limit, LIMITS.signupPerIp.windowSeconds)))
    return { error: "Too many sign-ups from this network. Please try again later.", values };

  const passwordHash = await hashPassword(password);
  const inserted = await db
    .insert(users)
    .values({ name, email, passwordHash, role: roleForEmail(email) })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (inserted.length === 0) {
    return { error: "An account with this email already exists. Sign in instead.", values };
  }
  return signInOrError(email, password);
}

/** Student enters the one-time code the tutor gave them and picks a new password. */
export async function resetPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const values = { email: field(form, "email"), code: field(form, "code") };
  const parsed = resetInput.safeParse({
    ...values,
    password: field(form, "password"),
    confirm: field(form, "confirm"),
  });
  if (!parsed.success) return { error: firstError(parsed.error), values };
  const { email, code, password } = parsed.data;
  const generic = { error: "That code isn't valid for this email, or it has expired. Ask your tutor for a new code.", values };
  if (!(await rateLimit(`reset:${await clientIp()}`, LIMITS.resetPerIp.limit, LIMITS.resetPerIp.windowSeconds)))
    return { error: "Too many attempts from this network. Please try again later.", values };

  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (
    !user ||
    !user.resetCodeHash ||
    !user.resetCodeExpiresAt ||
    user.resetCodeExpiresAt < new Date() ||
    user.resetCodeAttempts >= RESET_CODE_MAX_ATTEMPTS
  ) {
    return generic;
  }

  if (!resetCodeMatches(code, user.resetCodeHash)) {
    const attempts = user.resetCodeAttempts + 1;
    await db
      .update(users)
      .set(
        attempts >= RESET_CODE_MAX_ATTEMPTS
          ? { resetCodeAttempts: attempts, resetCodeHash: null, resetCodeExpiresAt: null }
          : { resetCodeAttempts: sql`${users.resetCodeAttempts} + 1` },
      )
      .where(eq(users.id, user.id));
    return generic;
  }

  const passwordHash = await hashPassword(password);
  const updated = await db
    .update(users)
    .set({
      passwordHash,
      sessionVersion: sql`${users.sessionVersion} + 1`, // signs out other devices
      failedLogins: 0,
      lockedUntil: null,
      resetCodeHash: null,
      resetCodeExpiresAt: null,
      resetCodeAttempts: 0,
    })
    // only if the code wasn't used or replaced in the meantime
    .where(and(eq(users.id, user.id), eq(users.resetCodeHash, user.resetCodeHash)))
    .returning({ id: users.id });
  if (updated.length === 0) return generic;

  redirect("/login?reset=1");
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
