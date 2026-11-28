import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, Timer } from "lucide-react";
import { db } from "@/db";
import { tests } from "@/db/schema";
import { Badge } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { TestStatusBadge } from "@/components/test-status";
import { TestTabs } from "@/components/test-builder/test-tabs";
import { requireTutor } from "@/lib/permissions";
import { TEST_TYPES } from "@/lib/test-shape";
import { uuid } from "@/lib/validators";
import { formatDuration } from "@/lib/utils";

export default async function TestLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ testId: string }>;
}) {
  await requireTutor();
  const { testId } = await params;
  if (!uuid.safeParse(testId).success) notFound();
  const [test] = await db.select().from(tests).where(eq(tests.id, testId));
  if (!test) notFound();

  return (
    <>
      <Link href="/tutor/tests" className="mb-3 inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800">
        <ArrowLeft className="h-4 w-4" /> All tests
      </Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900">{test.title}</h1>
            <TestStatusBadge status={test.status} windowStart={test.windowStart} windowEnd={test.windowEnd} />
            <Badge color="sand">{TEST_TYPES.find((t) => t.id === test.testType)?.label}</Badge>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-stone-500">
            <span className="flex items-center gap-1.5">
              <Timer className="h-4 w-4" /> {formatDuration(test.durationMinutes)}
            </span>
            <span className="flex items-center gap-1.5">
              <CalendarClock className="h-4 w-4" /> <LocalTime value={test.windowStart} /> → <LocalTime value={test.windowEnd} />
            </span>
          </div>
        </div>
      </div>
      <TestTabs testId={testId} />
      <div className="mt-6">{children}</div>
    </>
  );
}
