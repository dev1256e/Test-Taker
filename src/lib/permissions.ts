import { cache } from "react";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/db";
import { users } from "@/db/schema";

export type SessionUser = { id: string; role: "TUTOR" | "STUDENT"; email: string; name: string | null };

/**
 * The signed-in user, checked against the database on every request so that a
 * password reset (sessionVersion bump) or a deleted account ends old sessions.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth();
  const uid = session?.user?.id;
  if (!uid) return null;
  const [row] = await db
    .select({ id: users.id, role: users.role, email: users.email, name: users.name, sv: users.sessionVersion })
    .from(users)
    .where(eq(users.id, uid));
  if (!row || row.sv !== (session.user.sv ?? 0)) return null;
  return { id: row.id, role: row.role, email: row.email, name: row.name };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireTutor(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "TUTOR") redirect("/student");
  return user;
}

export async function requireStudent(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "STUDENT") redirect("/tutor");
  return user;
}
