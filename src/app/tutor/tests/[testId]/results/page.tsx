import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { db } from "@/db";
import { tests } from "@/db/schema";
import { Alert, Badge, Card, EmptyState, buttonClass } from "@/components/ui";
import { Countdown, LocalTime } from "@/components/local-time";
import { AutoRefresh } from "@/components/auto-refresh";
import { ResultsPublishToggle } from "@/components/review/results-actions";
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
  const [test] = await db.select().from(tests).where(eq(tests.id, testId));
  if (!test) notFound();

  const [{ rows, sections }, qs] = await Promise.all([loadResultsRows(testId), getTestQuestions(testId)]);
  const maxMarks = qs.reduce((s, q) => s + q.marks, 0);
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

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Stat label="Assigned" value={rows.length} />
        <Stat label="Writing now" value={inProgress} />
        <Stat label="Submitted" value={finished.length} />
        <Stat label="To grade" value={pendingGrading} />
        <Stat label="Average" value={avg == null ? "–" : `${formatMarks(Math.round(avg * 100) / 100)} / ${formatMarks(maxMarks)}`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-stone-600">
          {isLive ? (
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live monitor. Refreshes every 15 seconds. Viewing only. You don&apos;t need to stay on this page.
            </span>
          ) : test.resultsPublished ? (
            <Badge color="green">Results are visible to students</Badge>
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
        <Alert tone="warning">
          {pendingGrading} submitted attempt{pendingGrading === 1 ? " has" : "s have"} coding answers waiting for marks. Open an attempt to grade it.
        </Alert>
      )}

      {rows.length === 0 ? (
        <EmptyState>
          No students assigned yet. <Link className="text-brand-600 hover:underline" href={`/tutor/tests/${testId}/assign`}>Assign students</Link>.
        </EmptyState>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">MCQ</th>
                <th className="px-4 py-3">Coding</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3" title="Tab switches / fullscreen exits / blocked pastes">Proctoring</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map(({ student, attempt, live }) => (
                <tr key={student.id} className="hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-stone-900">{student.name ?? student.email}</div>
                    <div className="text-xs text-stone-500">{student.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    {!attempt ? (
                      ws === "CLOSED" ? <Badge color="red">Missed</Badge> : <Badge>Not started</Badge>
                    ) : attempt.status === "IN_PROGRESS" ? (
                      <div>
                        <Badge color="amber">In progress</Badge>
                        {live && (
                          <div className="mt-1 text-xs text-stone-500">
                            Section {live.sectionIndex + 1}/{sections.length}: {live.sectionTitle}
                            <br />
                            Test ends in <Countdown to={attempt.deadlineAt} className="font-mono" />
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
                  <td className="px-4 py-3 tabular-nums">{attempt && attempt.status !== "IN_PROGRESS" ? formatMarks(attempt.mcqScore) : "–"}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {attempt && attempt.status !== "IN_PROGRESS" ? (
                      attempt.gradingComplete ? formatMarks(attempt.dsaScore) : <Badge color="amber">Needs grading</Badge>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums">
                    {attempt && attempt.status !== "IN_PROGRESS" ? `${formatMarks(attempt.totalScore)} / ${formatMarks(maxMarks)}` : "–"}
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
                      <Link href={`/tutor/attempts/${attempt.id}`} className="font-medium text-brand-600 hover:underline">
                        {attempt.status === "IN_PROGRESS" ? "View" : attempt.gradingComplete ? "Review" : "Grade"}
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="text-xs text-stone-500">{label}</div>
      <div className="mt-1 text-xl font-semibold text-stone-900">{value}</div>
    </Card>
  );
}
