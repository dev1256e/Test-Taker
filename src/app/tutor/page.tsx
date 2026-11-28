import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { CalendarClock, ChevronRight, FilePen, Files, PenLine, Plus, Radio, Users } from "lucide-react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { Badge, Card, CardHeader, CardTitle, LinkButton, PageHeader, StatCard } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { listTestsWithStats, sweepExpiredAttempts } from "@/lib/tutor-queries";
import { windowState } from "@/lib/timing";
import { requireTutor } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function TutorDashboard() {
  const user = await requireTutor();
  await sweepExpiredAttempts();
  const [rows, [{ n: studentCount }]] = await Promise.all([
    listTestsWithStats(),
    db.select({ n: sql<number>`count(*)::int` }).from(users).where(eq(users.role, "STUDENT")),
  ]);
  const now = new Date();
  const ws = (r: (typeof rows)[number]) => windowState(now, r.test.windowStart, r.test.windowEnd);
  const live = rows.filter((r) => r.test.status === "PUBLISHED" && ws(r) === "LIVE");
  const upcoming = rows
    .filter((r) => r.test.status === "PUBLISHED" && ws(r) === "UPCOMING")
    .sort((a, b) => a.test.windowStart.getTime() - b.test.windowStart.getTime());
  const grading = rows.filter((r) => r.needsGrading > 0);
  const unpublished = rows.filter((r) => r.test.status === "PUBLISHED" && r.finished > 0 && r.needsGrading === 0 && !r.test.resultsPublished && ws(r) === "CLOSED");
  const drafts = rows.filter((r) => r.test.status === "DRAFT");
  const toGrade = grading.reduce((s, r) => s + r.needsGrading, 0);
  const firstName = user.name?.split(" ")[0];

  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title={`Welcome back${firstName ? `, ${firstName}` : ""}`}
        subtitle="Create a test, assign it, and it runs by itself. Come back to grade coding answers and publish results."
        actions={
          <LinkButton href="/tutor/tests/new">
            <Plus className="h-4 w-4" /> New test
          </LinkButton>
        }
      />
      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Link href="/tutor/students" className="rounded-2xl transition-transform hover:-translate-y-0.5">
          <StatCard label="Students" value={studentCount} icon={<Users className="h-4 w-4" />} />
        </Link>
        <Link href="/tutor/tests" className="rounded-2xl transition-transform hover:-translate-y-0.5">
          <StatCard label="Tests" value={rows.length} icon={<Files className="h-4 w-4" />} />
        </Link>
        <StatCard label="Live now" value={live.length} icon={<Radio className="h-4 w-4" />} />
        <StatCard label="To grade" value={toGrade} icon={<PenLine className="h-4 w-4" />} hint={toGrade ? "coding answers waiting" : undefined} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Live now" icon={<Radio className="h-4 w-4 text-emerald-600" />} empty="No test is running right now.">
          {live.map((r) => (
            <Row key={r.test.id} href={`/tutor/tests/${r.test.id}/results`} title={r.test.title} badge={<Badge color="green" dot>Live</Badge>}>
              {r.inProgress} writing · {r.finished}/{r.assigned} submitted · closes <LocalTime value={r.test.windowEnd} />
            </Row>
          ))}
        </Panel>
        <Panel title="Needs your attention" icon={<PenLine className="h-4 w-4 text-amber-600" />} empty="All caught up.">
          {grading.map((r) => (
            <Row key={r.test.id} href={`/tutor/tests/${r.test.id}/results`} title={r.test.title} badge={<Badge color="amber">Grade</Badge>}>
              {r.needsGrading} attempt{r.needsGrading === 1 ? "" : "s"} with ungraded coding answers
            </Row>
          ))}
          {unpublished.map((r) => (
            <Row key={r.test.id} href={`/tutor/tests/${r.test.id}/results`} title={r.test.title} badge={<Badge color="brand">Publish</Badge>}>
              All graded. Results not published yet.
            </Row>
          ))}
        </Panel>
        <Panel title="Upcoming" icon={<CalendarClock className="h-4 w-4 text-sage-600" />} empty="No scheduled tests.">
          {upcoming.map((r) => (
            <Row key={r.test.id} href={`/tutor/tests/${r.test.id}/edit`} title={r.test.title}>
              Opens <LocalTime value={r.test.windowStart} /> · {r.assigned} assigned
            </Row>
          ))}
        </Panel>
        <Panel title="Drafts" icon={<FilePen className="h-4 w-4 text-stone-500" />} empty="No drafts.">
          {drafts.map((r) => (
            <Row key={r.test.id} href={`/tutor/tests/${r.test.id}/edit`} title={r.test.title} badge={<Badge>Draft</Badge>}>
              {r.assigned} assigned · opens <LocalTime value={r.test.windowStart} />
            </Row>
          ))}
        </Panel>
      </div>
    </>
  );
}

function Panel({ title, icon, empty, children }: { title: string; icon: React.ReactNode; empty: string; children: React.ReactNode[] }) {
  const items = children.flat().filter(Boolean);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {icon} {title}
        </CardTitle>
        {items.length > 0 && <span className="text-xs text-stone-400">{items.length}</span>}
      </CardHeader>
      {items.length ? <ul className="divide-y divide-stone-100">{items}</ul> : <div className="px-5 py-8 text-center text-sm text-stone-400">{empty}</div>}
    </Card>
  );
}

function Row({ href, title, badge, children }: { href: string; title: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-stone-50">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-medium text-stone-900">{title}</span>
            {badge}
          </div>
          <div className="mt-0.5 truncate text-sm text-stone-500">{children}</div>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-stone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-stone-500" />
      </Link>
    </li>
  );
}
