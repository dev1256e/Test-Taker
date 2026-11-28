import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { attempts, publicUserColumns, testAssignments, tests, users } from "@/db/schema";
import { Alert } from "@/components/ui";
import { AssignForm } from "@/components/test-builder/assign-form";
import { requireTutor } from "@/lib/permissions";
import { uuid } from "@/lib/validators";

export const dynamic = "force-dynamic";

export default async function AssignPage({ params }: { params: Promise<{ testId: string }> }) {
  await requireTutor();
  const { testId } = await params;
  if (!uuid.safeParse(testId).success) notFound();
  const [test] = await db.select().from(tests).where(eq(tests.id, testId));
  if (!test) notFound();

  const [students, assigned, started] = await Promise.all([
    db.select(publicUserColumns).from(users).where(eq(users.role, "STUDENT")).orderBy(asc(users.name), asc(users.email)),
    db.select({ id: testAssignments.studentId }).from(testAssignments).where(eq(testAssignments.testId, testId)),
    db.select({ id: attempts.studentId }).from(attempts).where(eq(attempts.testId, testId)),
  ]);

  return (
    <div className="space-y-4">
      {test.status === "DRAFT" && (
        <Alert tone="info">
          This test is a draft. You can assign students now, but they&apos;ll only see it after you publish it from the Build tab.
        </Alert>
      )}
      <AssignForm
        testId={testId}
        students={students.map((s) => ({ id: s.id, name: s.name, email: s.email }))}
        assignedIds={assigned.map((a) => a.id)}
        startedIds={started.map((s) => s.id)}
      />
    </div>
  );
}
