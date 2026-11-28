import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { eq, sql } from "drizzle-orm";
import { authConfig } from "./auth.config";
import { db } from "@/db";
import { users } from "@/db/schema";
import { DUMMY_HASH, verifyPassword } from "@/lib/password";
import { loginInput } from "@/lib/validators";
import { clientIpFrom, LIMITS, rateLimit } from "@/lib/rate-limit";

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export function tutorEmail(): string {
  return (process.env.TUTOR_EMAIL ?? "").trim().toLowerCase();
}

export function roleForEmail(email: string): "TUTOR" | "STUDENT" {
  return email.trim().toLowerCase() === tutorEmail() ? "TUTOR" : "STUDENT";
}

class InvalidLogin extends CredentialsSignin {
  code = "invalid";
}
class LockedLogin extends CredentialsSignin {
  code = "locked";
}
class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        // Per-IP limit stops password-spraying across many accounts.
        const ip = clientIpFrom(request.headers);
        if (!(await rateLimit(`login:${ip}`, LIMITS.loginPerIp.limit, LIMITS.loginPerIp.windowSeconds)))
          throw new RateLimited();

        const parsed = loginInput.safeParse(raw);
        if (!parsed.success) throw new InvalidLogin();
        const { email, password } = parsed.data;

        const [user] = await db.select().from(users).where(eq(users.email, email));
        if (!user) {
          await verifyPassword(password, DUMMY_HASH); // similar timing for unknown emails
          throw new InvalidLogin();
        }
        if (user.lockedUntil && user.lockedUntil > new Date()) throw new LockedLogin();

        const ok = await verifyPassword(password, user.passwordHash);
        if (!ok) {
          const failed = user.failedLogins + 1;
          await db
            .update(users)
            .set(
              failed >= MAX_FAILED_LOGINS
                ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
                : { failedLogins: sql`${users.failedLogins} + 1` },
            )
            .where(eq(users.id, user.id));
          if (failed >= MAX_FAILED_LOGINS) throw new LockedLogin();
          throw new InvalidLogin();
        }

        // The tutor is whoever owns TUTOR_EMAIL; keep the stored role in sync with it.
        const role = roleForEmail(user.email);
        await db
          .update(users)
          .set({ failedLogins: 0, lockedUntil: null, role })
          .where(eq(users.id, user.id));

        return { id: user.id, email: user.email, name: user.name, role, sv: user.sessionVersion };
      },
    }),
  ],
});
