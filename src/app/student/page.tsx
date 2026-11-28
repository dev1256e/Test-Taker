import { Award, CalendarClock, CheckCircle2, ClipboardList, Clock, FileQuestion, Hourglass, PlayCircle } from "lucide-react";
import { Badge, Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { StartGateCard } from "@/components/test-player/start-gate";
import { requireStudent } from "@/lib/permissions";
import { listStudentTests } from "@/lib/student-queries";
import { shapeLabel } from "@/lib/test-shape";
import { windowState } from "@/lib/timing";
import { formatDuration, formatMarks } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Row = Awaited<ReturnType<typeof listStudentTests>>[number];

export default async function StudentDashboard() {
  const user = await requireStudent();
  const rows = await listStudentTests(user.id);
  const now = new Date();
  const serverNow = now.toISOString();

  const live = rows.filter(
    (r) => windowState(now, r.test.windowStart, r.test.windowEnd) === "LIVE" && (!r.attempt || r.attempt.status === "IN_PROGRESS"),
  );
  const upcoming = rows
    .filter((r) => windowState(now, r.test.windowStart, r.test.windowEnd) === "UPCOMING")
    .sort((a, b) => a.test.windowStart.getTime() - b.test.windowStart.getTime());
  const completed = rows.filter((r) => r.attempt && r.attempt.status !== "IN_PROGRESS");
  const missed = rows.filter((r) => !r.attempt && windowState(now, r.test.windowStart, r.test.windowEnd) === "CLOSED");
  const firstName = user.name?.split(" ")[0];

  return (
    <>
      <PageHeader
        eyebrow="My tests"
        title={`Hi${firstName ? `, ${firstName}` : ""} 👋`}
        subtitle={
          live.length
            ? `You have ${live.length} test${live.length === 1 ? "" : "s"} open right now.`
            : upcoming.length
              ? "Your next test is coming up. The Start button appears here when it opens."
              : "Your assigned tests appear here."
        }
      />

      {rows.length === 0 && (
        <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="No tests yet">
          Your tutor hasn&apos;t assigned you a test yet. When they do, it will show up here.
        </EmptyState>
      )}

      {live.length > 0 && (
        <Group title="Open now" count={live.length}>
          {live.map((r) => (
            <Card key={r.test.id} className="overflow-hidden border-emerald-200">
              <div className="h-1 bg-gradient-to-r from-emerald-400 to-brand-500" />
              <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                <TestInfo r={r}>
                  <Badge color="green" dot>Open</Badge>
                  {r.attempt?.status === "IN_PROGRESS" && <Badge color="amber">In progress</Badge>}
                </TestInfo>
                <div className="flex items-center gap-3">
                  <span className="hidden text-xs text-stone-500 sm:block">
                    Closes <LocalTime value={r.test.windowEnd} />
                  </span>
                  {r.attempt ? (
                    <LinkButton href={`/student/attempts/${r.attempt.id}`}>
                      <PlayCircle className="h-4 w-4" /> Resume
                    </LinkButton>
                  ) : (
                    <LinkButton href={`/student/tests/${r.test.id}`}>
                      <PlayCircle className="h-4 w-4" /> Start test
                    </LinkButton>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </Group>
      )}

      {upcoming.length > 0 && (
        <Group title="Upcoming" count={upcoming.length}>
          {upcoming.map((r) => (
            <Card key={r.test.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <TestInfo r={r}>
                <Badge color="sage">
                  <CalendarClock className="h-3 w-3" /> <LocalTime value={r.test.windowStart} />
                </Badge>
              </TestInfo>
              <StartGateCard
                testId={r.test.id}
                windowStart={r.test.windowStart.toISOString()}
                windowEnd={r.test.windowEnd.toISOString()}
                serverNow={serverNow}
              />
            </Card>
          ))}
        </Group>
      )}

      {completed.length > 0 && (
        <Group title="Completed" count={completed.length}>
          {completed.map((r) => (
            <Card key={r.test.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <TestInfo r={r}>
                {r.attempt!.status === "AUTO_SUBMITTED" ? <Badge color="amber">Auto-submitted</Badge> : <Badge color="brand">Submitted</Badge>}
              </TestInfo>
              {r.test.resultsPublished ? (
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-[11px] uppercase tracking-wide text-stone-500">Score</div>
                    <div className="text-lg font-semibold tabular-nums text-stone-900">
                      {formatMarks(r.attempt!.totalScore)} <span className="text-sm font-normal text-stone-500">/ {formatMarks(r.totalMarks)}</span>
                    </div>
                  </div>
                  <LinkButton href={`/student/attempts/${r.attempt!.id}/result`} variant="outline">
                    <Award className="h-4 w-4" /> View result
                  </LinkButton>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-sm text-stone-500">
                  <Hourglass className="h-4 w-4" /> Awaiting results
                </span>
              )}
            </Card>
          ))}
        </Group>
      )}

      {missed.length > 0 && (
        <Group title="Missed" count={missed.length}>
          {missed.map((r) => (
            <Card key={r.test.id} className="p-5 opacity-70">
              <TestInfo r={r}>
                <Badge color="red">Not attempted</Badge>
              </TestInfo>
            </Card>
          ))}
        </Group>
      )}
    </>
  );
}

function TestInfo({ r, children }: { r: Row; children?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-stone-900">{r.test.title}</span>
        {children}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-500">
        <span className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" /> {formatDuration(r.test.durationMinutes)}
        </span>
        <span className="flex items-center gap-1.5">
          <FileQuestion className="h-3.5 w-3.5" /> {r.questionCount} question{r.questionCount === 1 ? "" : "s"}
        </span>
        <span className="flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5" /> {formatMarks(r.totalMarks)} marks
        </span>
        <span className="text-xs font-medium text-sand-700">{shapeLabel(r, r.test.testType)}</span>
      </div>
    </div>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-stone-500">
        {title}
        <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-medium text-stone-600">{count}</span>
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
