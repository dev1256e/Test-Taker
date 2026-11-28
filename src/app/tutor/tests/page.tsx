import Link from "next/link";
import { BarChart3, CalendarClock, Clock, FilePlus2, Hammer, Plus, Users } from "lucide-react";
import { Badge, Card, EmptyState, LinkButton, PageHeader, buttonClass } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { TestStatusBadge } from "@/components/test-status";
import { listTestsWithStats, sweepExpiredAttempts } from "@/lib/tutor-queries";
import { TEST_TYPES } from "@/lib/test-shape";
import { formatDuration } from "@/lib/utils";
import { requireTutor } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function TestsPage() {
  await requireTutor();
  await sweepExpiredAttempts();
  const rows = await listTestsWithStats();
  return (
    <>
      <PageHeader
        eyebrow="Tests"
        title="All tests"
        subtitle={`${rows.length} test${rows.length === 1 ? "" : "s"}`}
        actions={
          <LinkButton href="/tutor/tests/new">
            <Plus className="h-4 w-4" /> New test
          </LinkButton>
        }
      />
      {rows.length === 0 ? (
        <EmptyState
          icon={<FilePlus2 className="h-6 w-6" />}
          title="No tests yet"
          action={
            <LinkButton href="/tutor/tests/new">
              <Plus className="h-4 w-4" /> Create your first test
            </LinkButton>
          }
        >
          Build an MCQ quiz, a coding round, or a mixed exam with timed sections.
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <Card key={r.test.id} className="transition-shadow hover:shadow-pop">
              <div className="flex flex-wrap items-center gap-4 p-5">
                <Link href={`/tutor/tests/${r.test.id}/edit`} className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-stone-900 hover:underline">{r.test.title}</span>
                    <TestStatusBadge status={r.test.status} windowStart={r.test.windowStart} windowEnd={r.test.windowEnd} />
                    <Badge color="sand">{TEST_TYPES.find((t) => t.id === r.test.testType)?.label}</Badge>
                    {r.needsGrading > 0 && <Badge color="amber">{r.needsGrading} to grade</Badge>}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-500">
                    <span className="flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5" /> <LocalTime value={r.test.windowStart} />
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" /> {formatDuration(r.test.durationMinutes)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" /> {r.finished}/{r.assigned} submitted
                    </span>
                  </div>
                </Link>
                <div className="flex gap-2">
                  <Link href={`/tutor/tests/${r.test.id}/edit`} className={buttonClass("outline", "sm")}>
                    <Hammer className="h-3.5 w-3.5" /> Build
                  </Link>
                  <Link href={`/tutor/tests/${r.test.id}/assign`} className={buttonClass("outline", "sm")}>
                    <Users className="h-3.5 w-3.5" /> Students
                  </Link>
                  <Link href={`/tutor/tests/${r.test.id}/results`} className={buttonClass(r.needsGrading ? "primary" : "outline", "sm")}>
                    <BarChart3 className="h-3.5 w-3.5" /> Results
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
