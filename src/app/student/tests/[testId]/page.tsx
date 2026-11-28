import Link from "next/link";
import { and, asc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { attempts, questions, sections, testAssignments, tests } from "@/db/schema";
import { Alert, Card, CardBody, CardHeader, LinkButton } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { CountdownRefresh } from "@/components/auto-refresh";
import { Markdown } from "@/components/markdown";
import { StartButton } from "@/components/test-player/start-button";
import { requireStudent } from "@/lib/permissions";
import { computeAttemptDeadline, windowState } from "@/lib/timing";
import { uuid } from "@/lib/validators";
import { formatDuration, formatMarks } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TestInstructions({ params }: { params: Promise<{ testId: string }> }) {
  const user = await requireStudent();
  const { testId } = await params;
  if (!uuid.safeParse(testId).success) notFound();

  const [row] = await db
    .select({ test: tests })
    .from(testAssignments)
    .innerJoin(tests, eq(testAssignments.testId, tests.id))
    .where(and(eq(testAssignments.testId, testId), eq(testAssignments.studentId, user.id), eq(tests.status, "PUBLISHED")));
  if (!row) notFound();
  const test = row.test;

  const [attempt] = await db
    .select()
    .from(attempts)
    .where(and(eq(attempts.testId, testId), eq(attempts.studentId, user.id)));

  const secs = await db.select().from(sections).where(eq(sections.testId, testId)).orderBy(asc(sections.order));
  const qs = secs.length
    ? await db
        .select({ sectionId: questions.sectionId, type: questions.type, marks: questions.marks, negativeMarks: questions.negativeMarks })
        .from(questions)
        .where(inArray(questions.sectionId, secs.map((s) => s.id)))
    : [];
  const total = qs.reduce((s, q) => s + q.marks, 0);
  const hasNegative = qs.some((q) => q.negativeMarks > 0);

  const now = new Date();
  const ws = windowState(now, test.windowStart, test.windowEnd);
  const effective = computeAttemptDeadline(now, test.durationMinutes, test.windowEnd);
  const shortened = ws === "LIVE" && effective < new Date(now.getTime() + test.durationMinutes * 60_000);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="text-sm">
        <Link href="/student" className="text-stone-500 hover:text-stone-800">← My tests</Link>
      </div>
      <div>
        <h1 className="text-2xl font-semibold text-stone-900">{test.title}</h1>
        {test.description && <p className="mt-1 text-stone-600">{test.description}</p>}
      </div>

      <Card>
        <CardBody className="grid gap-4 text-sm sm:grid-cols-4">
          <Info label="Duration" value={formatDuration(test.durationMinutes)} />
          <Info label="Questions" value={String(qs.length)} />
          <Info label="Total marks" value={formatMarks(total)} />
          <Info label="Negative marking" value={hasNegative ? "Yes" : "No"} />
          <div className="sm:col-span-4 text-stone-500">
            Window: <LocalTime value={test.windowStart} /> → <LocalTime value={test.windowEnd} />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="font-medium">Sections (taken in this order)</CardHeader>
        <CardBody className="p-0">
          <ol className="divide-y divide-stone-100">
            {secs.map((s, i) => {
              const sq = qs.filter((q) => q.sectionId === s.id);
              return (
                <li key={s.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span>
                    <span className="mr-2 text-stone-400">{i + 1}.</span>
                    <span className="font-medium text-stone-800">{s.title}</span>
                    <span className="ml-2 text-stone-500">
                      {sq.length} question{sq.length === 1 ? "" : "s"} · {formatMarks(sq.reduce((a, q) => a + q.marks, 0))} marks
                    </span>
                  </span>
                  <span className="text-stone-600">{s.durationMinutes != null ? `${s.durationMinutes} min` : "No fixed time"}</span>
                </li>
              );
            })}
          </ol>
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="font-medium">Instructions</CardHeader>
        <CardBody className="space-y-3">
          {test.instructions.trim() && <Markdown className="prose-sm">{test.instructions}</Markdown>}
          <ul className="list-disc space-y-1 pl-5 text-sm text-stone-600">
            <li>Sections are taken in order. When a section ends (time up or you finish it) it locks, and you can&apos;t go back.</li>
            <li>The test runs in fullscreen. Leaving fullscreen or switching tabs is recorded and shown to your tutor.</li>
            <li>Copy and paste are disabled. Coding answers are written in the editor and are not run.</li>
            <li>Answers save automatically. If your browser closes, reopen the test to continue. The timer keeps running.</li>
          </ul>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          {attempt ? (
            attempt.status === "IN_PROGRESS" ? (
              <LinkButton href={`/student/attempts/${attempt.id}`} size="lg">Resume test</LinkButton>
            ) : test.resultsPublished ? (
              <LinkButton href={`/student/attempts/${attempt.id}/result`} size="lg">View result</LinkButton>
            ) : (
              <Alert tone="success">You have submitted this test. Results will appear once your tutor publishes them.</Alert>
            )
          ) : ws === "UPCOMING" ? (
            <div className="text-sm text-stone-600">
              The test opens in <CountdownRefresh to={test.windowStart} className="font-mono font-semibold text-stone-900" />.
            </div>
          ) : ws === "CLOSED" ? (
            <Alert tone="warning">The window for this test has closed.</Alert>
          ) : (
            <div className="space-y-4">
              {shortened && (
                <Alert tone="warning">
                  The window closes soon. If you start now you will have until <LocalTime value={effective} />, less than the full{" "}
                  {formatDuration(test.durationMinutes)}.
                </Alert>
              )}
              <StartButton testId={test.id} />
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-stone-500">{label}</div>
      <div className="mt-0.5 text-base font-semibold text-stone-900">{value}</div>
    </div>
  );
}
