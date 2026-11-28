import Link from "next/link";
import { Plus } from "lucide-react";
import { Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { TestStatusBadge } from "@/components/test-status";
import { listTestsWithStats, sweepExpiredAttempts } from "@/lib/tutor-queries";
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
        title="Tests"
        actions={
          <LinkButton href="/tutor/tests/new">
            <Plus className="h-4 w-4" /> New test
          </LinkButton>
        }
      />
      {rows.length === 0 ? (
        <EmptyState>
          No tests yet. <Link className="text-brand-600 hover:underline" href="/tutor/tests/new">Create your first test</Link>.
        </EmptyState>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3">Test</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Window</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map((r) => (
                <tr key={r.test.id} className="hover:bg-stone-50">
                  <td className="px-4 py-3 font-medium text-stone-900">
                    <Link href={`/tutor/tests/${r.test.id}/edit`} className="hover:underline">
                      {r.test.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <TestStatusBadge status={r.test.status} windowStart={r.test.windowStart} windowEnd={r.test.windowEnd} />
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    <LocalTime value={r.test.windowStart} /> → <LocalTime value={r.test.windowEnd} />
                  </td>
                  <td className="px-4 py-3 text-stone-600">{formatDuration(r.test.durationMinutes)}</td>
                  <td className="px-4 py-3 text-stone-600">{r.assigned}</td>
                  <td className="px-4 py-3 text-stone-600">
                    {r.finished}
                    {r.needsGrading > 0 && <span className="ml-1 text-amber-600">({r.needsGrading} to grade)</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-3 text-brand-600">
                      <Link href={`/tutor/tests/${r.test.id}/edit`} className="hover:underline">Edit</Link>
                      <Link href={`/tutor/tests/${r.test.id}/assign`} className="hover:underline">Assign</Link>
                      <Link href={`/tutor/tests/${r.test.id}/results`} className="hover:underline">Results</Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
