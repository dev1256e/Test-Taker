import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { Card, CardBody, CardHeader, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { TestStatusBadge } from "@/components/test-status";
import { listTestsWithStats, sweepExpiredAttempts } from "@/lib/tutor-queries";
import { windowState } from "@/lib/timing";
import { requireTutor } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function TutorDashboard() {
  await requireTutor();
  await sweepExpiredAttempts();
  const [rows, [{ n: studentCount }]] = await Promise.all([
    listTestsWithStats(),
    db.select({ n: sql<number>`count(*)::int` }).from(users).where(eq(users.role, "STUDENT")),
  ]);
  const now = new Date();
  const live = rows.filter((r) => r.test.status === "PUBLISHED" && windowState(now, r.test.windowStart, r.test.windowEnd) === "LIVE");
  const upcoming = rows.filter((r) => r.test.status === "PUBLISHED" && windowState(now, r.test.windowStart, r.test.windowEnd) === "UPCOMING");
  const grading = rows.filter((r) => r.needsGrading > 0);
  const unpublished = rows.filter((r) => r.test.status === "PUBLISHED" && r.finished > 0 && r.needsGrading === 0 && !r.test.resultsPublished && windowState(now, r.test.windowStart, r.test.windowEnd) === "CLOSED");
  const drafts = rows.filter((r) => r.test.status === "DRAFT");

  const stats = [
    { label: "Students", value: studentCount, href: "/tutor/students" },
    { label: "Tests", value: rows.length, href: "/tutor/tests" },
    { label: "Live now", value: live.length },
    { label: "Attempts to grade", value: grading.reduce((s, r) => s + r.needsGrading, 0) },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Create a test, assign it, and it runs by itself. Come back to grade coding answers and publish results."
        actions={
          <LinkButton href="/tutor/tests/new">
            <Plus className="h-4 w-4" /> New test
          </LinkButton>
        }
      />
      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((s) => {
          const inner = (
            <Card className="p-5">
              <div className="text-sm text-stone-500">{s.label}</div>
              <div className="mt-1 text-3xl font-semibold text-stone-900">{s.value}</div>
            </Card>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="hover:opacity-90">
              {inner}
            </Link>
          ) : (
            <div key={s.label}>{inner}</div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Live now" empty="No test is running right now.">
          {live.map((r) => (
            <Row key={r.test.id} href={`/tutor/tests/${r.test.id}/results`} title={r.test.title}>
              {r.inProgress} writing · {r.finished}/{r.assigned} submitted · closes <LocalTime value={r.test.windowEnd} />
            </Row>
          ))}
        </Section>
        <Section title="Needs grading" empty="Nothing to grade.">
          {grading.map((r) => (
            <Row key={r.test.id} href={`/tutor/tests/${r.test.id}/results`} title={r.test.title}>
              {r.needsGrading} attempt{r.needsGrading === 1 ? "" : "s"} with ungraded coding answers
            </Row>
          ))}
          {unpublished.map((r) => (
            <Row key={r.test.id} href={`/tutor/tests/${r.test.id}/results`} title={r.test.title}>
              All graded. Results not published yet.
            </Row>
          ))}
        </Section>
        <Section title="Upcoming" empty="No scheduled tests.">
          {upcoming.map((r) => (
            <Row key={r.test.id} href={`/tutor/tests/${r.test.id}/edit`} title={r.test.title}>
              Opens <LocalTime value={r.test.windowStart} /> · {r.assigned} assigned
            </Row>
          ))}
        </Section>
        <Section title="Drafts" empty="No drafts.">
          {drafts.map((r) => (
            <Row key={r.test.id} href={`/tutor/tests/${r.test.id}/edit`} title={r.test.title}>
              <TestStatusBadge status={r.test.status} windowStart={r.test.windowStart} windowEnd={r.test.windowEnd} /> · {r.assigned} assigned
            </Row>
          ))}
        </Section>
      </div>
    </>
  );
}

function Section({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  const items = children.flat().filter(Boolean);
  return (
    <Card>
      <CardHeader className="font-medium text-stone-800">{title}</CardHeader>
      <CardBody className="p-0">
        {items.length ? <ul className="divide-y divide-stone-100">{items}</ul> : <div className="p-5"><EmptyState>{empty}</EmptyState></div>}
      </CardBody>
    </Card>
  );
}

function Row({ href, title, children }: { href: string; title: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="block px-5 py-3 hover:bg-stone-50">
        <div className="font-medium text-stone-900">{title}</div>
        <div className="mt-0.5 text-sm text-stone-500">{children}</div>
      </Link>
    </li>
  );
}
