import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, publicUserColumns, testAssignments, users } from "@/db/schema";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { initials } from "@/components/app-header";
import { StudentAccountActions } from "@/components/students/student-account-actions";
import { requireTutor } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  await requireTutor();
  const assigned = db
    .select({ studentId: testAssignments.studentId, n: sql<number>`count(*)::int`.as("assigned_n") })
    .from(testAssignments)
    .groupBy(testAssignments.studentId)
    .as("a");
  const done = db
    .select({
      studentId: attempts.studentId,
      n: sql<number>`count(*) filter (where ${attempts.status} <> 'IN_PROGRESS')::int`.as("done_n"),
    })
    .from(attempts)
    .groupBy(attempts.studentId)
    .as("d");

  const rows = await db
    .select({
      // never load password hashes / reset-code hashes for display
      user: {
        ...publicUserColumns,
        lockedUntil: users.lockedUntil,
        resetCodeExpiresAt: users.resetCodeExpiresAt,
        hasResetCode: sql<boolean>`${users.resetCodeHash} is not null`,
      },
      assigned: sql<number>`coalesce(${assigned.n}, 0)`,
      completed: sql<number>`coalesce(${done.n}, 0)`,
    })
    .from(users)
    .leftJoin(assigned, eq(assigned.studentId, users.id))
    .leftJoin(done, eq(done.studentId, users.id))
    .where(eq(users.role, "STUDENT"))
    .orderBy(asc(users.name), asc(users.email));

  const now = new Date();

  return (
    <>
      <PageHeader
        title="Students"
        subtitle="Students appear here after they create an account on the sign-up page. If a student forgets their password, give them a reset code."
      />
      {rows.length === 0 ? (
        <EmptyState>
          No students yet. Share this website&apos;s link and ask your students to click <b>Create an account</b>.
        </EmptyState>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="hidden px-4 py-3 md:table-cell">Joined</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3">Completed</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3 text-right">Password</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map(({ user, assigned, completed }) => {
                const locked = !!user.lockedUntil && user.lockedUntil > now;
                const activeCode = !!user.hasResetCode && !!user.resetCodeExpiresAt && user.resetCodeExpiresAt > now;
                return (
                  <tr key={user.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sage-100 text-xs font-semibold text-sage-800">
                          {initials(user.name, user.email)}
                        </div>
                        <div>
                          <div className="font-medium text-stone-900">{user.name ?? user.email}</div>
                          <div className="text-xs text-stone-500">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-stone-600 md:table-cell">
                      <LocalTime value={user.createdAt} />
                    </td>
                    <td className="px-4 py-3 text-stone-600">{Number(assigned)}</td>
                    <td className="px-4 py-3 text-stone-600">{Number(completed)}</td>
                    <td className="px-4 py-3">
                      {locked ? (
                        <Badge color="red">Locked (too many wrong passwords)</Badge>
                      ) : activeCode ? (
                        <Badge color="sand">Reset code active</Badge>
                      ) : (
                        <Badge color="green">Active</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <StudentAccountActions
                        studentId={user.id}
                        studentName={user.name ?? user.email}
                        locked={locked}
                        hasActiveCode={activeCode}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
