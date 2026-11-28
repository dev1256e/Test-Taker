import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { tests } from "@/db/schema";
import { LocalTime } from "@/components/local-time";
import { TestStatusBadge } from "@/components/test-status";
import { TestTabs } from "@/components/test-builder/test-tabs";
import { uuid } from "@/lib/validators";
import { formatDuration } from "@/lib/utils";

export default async function TestLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;
  if (!uuid.safeParse(testId).success) notFound();
  const [test] = await db.select().from(tests).where(eq(tests.id, testId));
  if (!test) notFound();

  return (
    <>
      <div className="mb-2 text-sm">
        <Link href="/tutor/tests" className="text-stone-500 hover:text-stone-800">
          ← All tests
        </Link>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-stone-900">{test.title}</h1>
        <TestStatusBadge status={test.status} windowStart={test.windowStart} windowEnd={test.windowEnd} />
      </div>
      <div className="mb-4 text-sm text-stone-500">
        {formatDuration(test.durationMinutes)} · window <LocalTime value={test.windowStart} /> → <LocalTime value={test.windowEnd} />
      </div>
      <TestTabs testId={testId} />
      <div className="mt-6">{children}</div>
    </>
  );
}
