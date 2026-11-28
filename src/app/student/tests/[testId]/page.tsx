import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ArrowLeft, Award, BookOpen, Clock, FileQuestion, Layers, MinusCircle, PlayCircle, StickyNote } from "lucide-react";
import { db } from "@/db";
import { attempts, testAssignments, tests } from "@/db/schema";
import { Alert, Badge, Card, CardBody, CardHeader, CardTitle, LinkButton } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { Markdown } from "@/components/markdown";
import { StartButton } from "@/components/test-player/start-button";
import { StartGate } from "@/components/test-player/start-gate";
import { requireStudent } from "@/lib/permissions";
import { getOrderedSections, getTestQuestions } from "@/lib/attempt-engine";
import { buildInstructionContext, resolveInstructions } from "@/lib/instructions";
import { shapeLabel, testShape } from "@/lib/test-shape";
import { computeAttemptDeadline, windowState } from "@/lib/timing";
import { uuid } from "@/lib/validators";
import { formatDuration, formatMarks } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TestInstructions({ params }: { params: Promise<{ testId: string }> }) {
  const user = await requireStudent();
  const { testId } = await params;
  if (!uuid.safeParse(testId).success) notFound();

  const [[row], [attempt], secs, qs] = await Promise.all([
    db
      .select({ test: tests })
      .from(testAssignments)
      .innerJoin(tests, eq(testAssignments.testId, tests.id))
      .where(and(eq(testAssignments.testId, testId), eq(testAssignments.studentId, user.id), eq(tests.status, "PUBLISHED"))),
    db.select().from(attempts).where(and(eq(attempts.testId, testId), eq(attempts.studentId, user.id))),
    getOrderedSections(testId),
    getTestQuestions(testId),
  ]);
  if (!row) notFound();
  const test = row.test;

  const shape = testShape(secs, qs);
  const ctx = buildInstructionContext(test.durationMinutes, secs, qs);
  const groups = resolveInstructions(test.instructionPoints, ctx);
  const total = qs.reduce((s, q) => s + q.marks, 0);
  const now = new Date();
  const ws = windowState(now, test.windowStart, test.windowEnd);
  const effective = computeAttemptDeadline(now, test.durationMinutes, test.windowEnd);
  const shortened = ws === "LIVE" && effective.getTime() < now.getTime() + test.durationMinutes * 60_000 - 60_000;
  let n = 0;

  const tiles = [
    { icon: Clock, label: "Duration", value: formatDuration(test.durationMinutes) },
    { icon: FileQuestion, label: "Questions", value: String(qs.length) },
    { icon: Award, label: "Total marks", value: formatMarks(total) },
    shape.single
      ? { icon: MinusCircle, label: "Negative marking", value: ctx.anyNegative ? "Yes" : "No" }
      : { icon: Layers, label: "Sections", value: String(secs.length) },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/student" className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800">
        <ArrowLeft className="h-4 w-4" /> My tests
      </Link>

      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Badge color="sand">{shapeLabel(shape, test.testType)}</Badge>
          {ws === "LIVE" && <Badge color="green" dot>Open now</Badge>}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">{test.title}</h1>
        {test.description && <p className="mt-2 text-stone-600">{test.description}</p>}
        <p className="mt-2 text-sm text-stone-500">
          Open from <LocalTime value={test.windowStart} /> to <LocalTime value={test.windowEnd} />
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label} className="p-4">
            <t.icon className="h-5 w-5 text-sage-600" />
            <div className="mt-2 text-xs text-stone-500">{t.label}</div>
            <div className="text-lg font-semibold text-stone-900">{t.value}</div>
          </Card>
        ))}
      </div>

      {!shape.single && (
        <Card>
          <CardHeader>
            <CardTitle>Sections</CardTitle>
            <span className="text-xs text-stone-500">Taken in this order</span>
          </CardHeader>
          <ol className="divide-y divide-stone-100">
            {secs.map((s, i) => {
              const sq = qs.filter((q) => q.sectionId === s.id);
              return (
                <li key={s.id} className="flex items-center gap-4 px-5 py-3 text-sm">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-stone-900">{s.title}</div>
                    <div className="text-xs text-stone-500">
                      {sq.length} question{sq.length === 1 ? "" : "s"} · {formatMarks(sq.reduce((a, q) => a + q.marks, 0))} marks
                    </div>
                  </div>
                  <span className="text-stone-600">{s.durationMinutes != null ? formatDuration(s.durationMinutes) : "Remaining time"}</span>
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      {groups.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-sage-600" /> Instructions
            </CardTitle>
          </CardHeader>
          <CardBody className="space-y-5">
            {groups.map((g) => (
              <section key={g.group}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-sage-700">{g.label}</h3>
                <ol className="space-y-2">
                  {g.items.map((t) => (
                    <li key={t} className="flex gap-3 text-sm leading-relaxed text-stone-700">
                      <span className="w-5 shrink-0 text-right tabular-nums text-stone-400">{++n}.</span>
                      <Markdown className="prose-sm prose-p:my-0 prose-strong:text-stone-900">{t}</Markdown>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            {qs.length > 1 && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-surface px-4 py-3 text-xs text-stone-600">
                <span className="font-semibold text-stone-700">Question palette:</span>
                <span className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500 text-[11px] font-semibold text-white">1</span> Answered
                </span>
                <span className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border border-stone-300 bg-white text-[11px] font-semibold">2</span> Not answered
                </span>
                <span className="flex items-center gap-2">
                  <span className="relative flex h-6 w-6 items-center justify-center rounded-md border border-stone-300 bg-white text-[11px] font-semibold">
                    3<span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-sand-500" />
                  </span>
                  Marked for review
                </span>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {test.instructions.trim() && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-sand-600" /> Note from your tutor
            </CardTitle>
          </CardHeader>
          <CardBody>
            <Markdown className="prose-sm">{test.instructions}</Markdown>
          </CardBody>
        </Card>
      )}

      <Card className="border-brand-200">
        <CardBody className="p-5 sm:p-6">
          {attempt ? (
            attempt.status === "IN_PROGRESS" ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-stone-600">You have already started this test. Your timer is running.</span>
                <LinkButton href={`/student/attempts/${attempt.id}`} size="lg">
                  <PlayCircle className="h-5 w-5" /> Resume test
                </LinkButton>
              </div>
            ) : test.resultsPublished ? (
              <LinkButton href={`/student/attempts/${attempt.id}/result`} size="lg">View result</LinkButton>
            ) : (
              <Alert tone="success">You have submitted this test. Results appear once your tutor publishes them.</Alert>
            )
          ) : (
            <StartGate windowStart={test.windowStart.toISOString()} windowEnd={test.windowEnd.toISOString()} serverNow={now.toISOString()}>
              <div className="space-y-4">
                {shortened && (
                  <Alert tone="warning">
                    The window closes soon. If you start now you&apos;ll have until <LocalTime value={effective} />, less than the full{" "}
                    {formatDuration(test.durationMinutes)}.
                  </Alert>
                )}
                <StartButton testId={test.id} preloadEditor={shape.hasDsa} />
              </div>
            </StartGate>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
