import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { CheckCircle2, ClipboardCheck, Download, PenLine, Sigma, Users, UserRoundPen } from "lucide-react";
import { db } from "@/db";
import { tests } from "@/db/schema";
import { Alert, Badge, Card, EmptyState, StatCard, buttonClass } from "@/components/ui";
import { Countdown, LocalTime } from "@/components/local-time";
import { AutoRefresh } from "@/components/auto-refresh";
import { ResultsPublishToggle } from "@/components/review/results-actions";
import { initials } from "@/components/app-header";
import { requireTutor } from "@/lib/permissions";
import { loadResultsRows } from "@/lib/results-data";
import { getTestQuestions } from "@/lib/attempt-engine";
import { windowState } from "@/lib/timing";
import { uuid } from "@/lib/validators";
import { formatMarks } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ResultsPage({ params }: { params: Promise<{ testId: string }> }) {
  await requireTutor();
  const { testId } = await params;
  if (!uuid.safeParse(testId).success) notFound();
  const [[test], { rows, sections }, qs] = await Promise.all([
    db.select().from(tests).where(eq(tests.id, testId)),
    loadResultsRows(testId),
    getTestQuestions(testId),
  ]);
  if (!test) notFound();

  const maxMarks = qs.reduce((s, q) => s + q.marks, 0);
  const hasMcq = qs.some((q) => q.type === "MCQ");
  const hasDsa = qs.some((q) => q.type === "DSA");
  const ws = windowState(new Date(), test.windowStart, test.windowEnd);
  const isLive = test.status === "PUBLISHED" && ws === "LIVE";

  const finished = rows.filter((r) => r.attempt && r.attempt.status !== "IN_PROGRESS");
  const inProgress = rows.filter((r) => r.attempt?.status === "IN_PROGRESS").length;
  const pendingGrading = finished.filter((r) => !r.attempt!.gradingComplete).length;
  const avg = finished.length ? finished.reduce((s, r) => s + r.attempt!.totalScore, 0) / finished.length : null;

  return (
    <div className="space-y-6">
      {isLive && <AutoRefresh seconds={15} />}

      <div className={`grid grid-cols-2 gap-4 ${hasDsa ? "md:grid-cols-5" : "md:grid-cols-4"}`}>
        <StatCard label="Assigned" value={rows.length} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Writing now" value={inProgress} icon={<UserRoundPen className="h-4 w-4" />} />
        <StatCard label="Submitted" value={finished.length} icon={<CheckCircle2 className="h-4 w-4" />} />
        {hasDsa && <StatCard label="To grade" value={pendingGrading} icon={<PenLine className="h-4 w-4" />} />}
        <StatCard
          label="Average"
          value={avg == null ? "–" : formatMarks(Math.round(avg * 100) / 100)}
          hint={avg == null ? undefined : `out of ${formatMarks(maxMarks)}`}
          icon={<Sigma className="h-4 w-4" />}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-stone-600">
          {isLive ? (
            <span className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
              </span>
              Live view, refreshing every 15 s. You don&apos;t need to stay on this page.
            </span>
          ) : test.resultsPublished ? (
            <Badge color="green" dot>Results visible to students</Badge>
          ) : (
            <span>Results are hidden from students until you publish them.</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/tutor/tests/${testId}/results/csv`} className={buttonClass("outline")} download>
            <Download className="h-4 w-4" /> Export CSV
          </a>
          <ResultsPublishToggle testId={testId} published={test.resultsPublished} pendingGrading={pendingGrading} />
        </div>
      </div>

      {hasDsa && pendingGrading > 0 && (
        <Alert tone="warning" icon={<PenLine className="h-4 w-4" />}>
          {pendingGrading} submitted attempt{pendingGrading === 1 ? " has" : "s have"} coding answers waiting for marks. Open an attempt to grade it.
        </Alert>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title="No students assigned yet"
          action={
            <Link className={buttonClass("primary")} href={`/tutor/tests/${testId}/assign`}>
              Assign students
            </Link>
          }
        >
          Choose who should take this test.
        </EmptyState>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-stone-100 text-left text-xs font-medium uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-5 py-3">Student</th>
                <th className="px-4 py-3">Status</th>
                {hasMcq && hasDsa && <th className="px-4 py-3">MCQ</th>}
                {hasMcq && hasDsa && <th className="px-4 py-3">Coding</th>}
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3" title="Tab switches / fullscreen exits / blocked pastes">Proctoring</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map(({ student, attempt, live }) => {
                const done = attempt && attempt.status !== "IN_PROGRESS";
                return (
                  <tr key={student.id} className="transition-colors hover:bg-stone-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sage-100 text-xs font-semibold text-sage-800">
                          {initials(student.name, student.email)}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-stone-900">{student.name ?? student.email}</div>
                          <div className="truncate text-xs text-stone-500">{student.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {!attempt ? (
                        ws === "CLOSED" ? <Badge color="red">Missed</Badge> : <Badge>Not started</Badge>
                      ) : attempt.status === "IN_PROGRESS" ? (
                        <div>
                          <Badge color="amber" dot>Writing</Badge>
                          {live && (
                            <div className="mt-1 text-xs text-stone-500">
                              {sections.length > 1 && <>Section {live.sectionIndex + 1}/{sections.length} · </>}
                              ends in <Countdown to={attempt.deadlineAt} className="font-mono" />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <Badge color={attempt.status === "SUBMITTED" ? "green" : "brand"}>
                            {attempt.status === "SUBMITTED" ? "Submitted" : "Auto-submitted"}
                          </Badge>
                          <div className="mt-1 text-xs text-stone-500">
                            <LocalTime value={attempt.submittedAt ?? attempt.deadlineAt} />
                          </div>
                        </div>
                      )}
                    </td>
                    {hasMcq && hasDsa && <td className="px-4 py-3 tabular-nums">{done ? formatMarks(attempt.mcqScore) : "–"}</td>}
                    {hasMcq && hasDsa && (
                      <td className="px-4 py-3 tabular-nums">
                        {done ? attempt.gradingComplete ? formatMarks(attempt.dsaScore) : <Badge color="amber">To grade</Badge> : "–"}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      {done ? (
                        hasDsa && !hasMcq && !attempt.gradingComplete ? (
                          <Badge color="amber">To grade</Badge>
                        ) : (
                          <span className="font-semibold tabular-nums text-stone-900">
                            {formatMarks(attempt.totalScore)} <span className="font-normal text-stone-400">/ {formatMarks(maxMarks)}</span>
                          </span>
                        )
                      ) : (
                        "–"
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {attempt ? (
                        <div className="space-y-1 whitespace-nowrap">
                          <span className={attempt.tabSwitchCount + attempt.fullscreenExitCount + attempt.pasteBlockedCount > 0 ? "text-amber-700" : "text-stone-500"}>
                            {attempt.tabSwitchCount} tab · {attempt.fullscreenExitCount} fs · {attempt.pasteBlockedCount} paste
                          </span>
                          {attempt.serverFlagCount > 0 && (
                            <div>
                              <Badge color="red">⚠ {attempt.serverFlagCount} integrity flag{attempt.serverFlagCount === 1 ? "" : "s"}</Badge>
                            </div>
                          )}
                        </div>
                      ) : (
                        "–"
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {attempt && (
                        <Link href={`/tutor/attempts/${attempt.id}`} className={buttonClass(done && !attempt.gradingComplete ? "primary" : "outline", "sm")}>
                          {attempt.status === "IN_PROGRESS" ? "View" : attempt.gradingComplete ? "Review" : "Grade"}
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
