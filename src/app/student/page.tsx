import { Badge, Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { CountdownRefresh } from "@/components/auto-refresh";
import { requireStudent } from "@/lib/permissions";
import { listStudentTests } from "@/lib/student-queries";
import { windowState } from "@/lib/timing";
import { formatDuration, formatMarks } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentDashboard() {
  const user = await requireStudent();
  const rows = await listStudentTests(user.id);
  const now = new Date();

  const live = rows.filter(
    (r) => windowState(now, r.test.windowStart, r.test.windowEnd) === "LIVE" && (!r.attempt || r.attempt.status === "IN_PROGRESS"),
  );
  const upcoming = rows.filter((r) => windowState(now, r.test.windowStart, r.test.windowEnd) === "UPCOMING");
  const completed = rows.filter((r) => r.attempt && r.attempt.status !== "IN_PROGRESS");
  const missed = rows.filter((r) => !r.attempt && windowState(now, r.test.windowStart, r.test.windowEnd) === "CLOSED");

  return (
    <>
      <PageHeader title={`Hi${user.name ? `, ${user.name.split(" ")[0]}` : ""} 👋`} subtitle="Your assigned tests appear here." />

      {rows.length === 0 && (
        <EmptyState>
          No tests assigned yet. Your tutor will assign tests to you. Check back here once they do.
        </EmptyState>
      )}

      {live.length > 0 && (
        <Group title="Live now">
          {live.map((r) => (
            <Card key={r.test.id} className="flex flex-wrap items-center justify-between gap-4 border-emerald-200 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-stone-900">{r.test.title}</span>
                  <Badge color="green">Live</Badge>
                  {r.attempt?.status === "IN_PROGRESS" && <Badge color="amber">In progress</Badge>}
                </div>
                <div className="mt-1 text-sm text-stone-500">
                  {formatDuration(r.test.durationMinutes)} · {r.questionCount} questions · {formatMarks(r.totalMarks)} marks · closes{" "}
                  <LocalTime value={r.test.windowEnd} />
                </div>
              </div>
              {r.attempt ? (
                <LinkButton href={`/student/attempts/${r.attempt.id}`}>Resume test</LinkButton>
              ) : (
                <LinkButton href={`/student/tests/${r.test.id}`}>Start test</LinkButton>
              )}
            </Card>
          ))}
        </Group>
      )}

      {upcoming.length > 0 && (
        <Group title="Upcoming">
          {upcoming.map((r) => (
            <Card key={r.test.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="font-semibold text-stone-900">{r.test.title}</div>
                <div className="mt-1 text-sm text-stone-500">
                  Opens <LocalTime value={r.test.windowStart} /> · {formatDuration(r.test.durationMinutes)} · {r.questionCount} questions
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-stone-500">
                  Starts in <CountdownRefresh to={r.test.windowStart} className="font-mono font-medium text-stone-800" />
                </span>
                <LinkButton href={`/student/tests/${r.test.id}`} variant="outline">View details</LinkButton>
              </div>
            </Card>
          ))}
        </Group>
      )}

      {completed.length > 0 && (
        <Group title="Completed">
          {completed.map((r) => (
            <Card key={r.test.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-stone-900">{r.test.title}</span>
                  {r.attempt!.status === "AUTO_SUBMITTED" && <Badge color="amber">Auto-submitted</Badge>}
                </div>
                <div className="mt-1 text-sm text-stone-500">
                  Submitted <LocalTime value={r.attempt!.submittedAt ?? r.attempt!.deadlineAt} />
                </div>
              </div>
              {r.test.resultsPublished ? (
                <div className="flex items-center gap-4">
                  <span className="text-lg font-semibold text-stone-900">
                    {formatMarks(r.attempt!.totalScore)} <span className="text-sm font-normal text-stone-500">/ {formatMarks(r.totalMarks)}</span>
                  </span>
                  <LinkButton href={`/student/attempts/${r.attempt!.id}/result`} variant="outline">View result</LinkButton>
                </div>
              ) : (
                <Badge color="neutral">Awaiting results</Badge>
              )}
            </Card>
          ))}
        </Group>
      )}

      {missed.length > 0 && (
        <Group title="Missed">
          {missed.map((r) => (
            <Card key={r.test.id} className="p-5 opacity-75">
              <div className="font-semibold text-stone-900">{r.test.title}</div>
              <div className="mt-1 text-sm text-stone-500">
                Window closed <LocalTime value={r.test.windowEnd} />. Not attempted.
              </div>
            </Card>
          ))}
        </Group>
      )}
    </>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
