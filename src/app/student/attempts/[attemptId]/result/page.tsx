import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { attempts } from "@/db/schema";
import { Alert, Card } from "@/components/ui";
import { AttemptReview } from "@/components/review/attempt-review";
import { requireStudent } from "@/lib/permissions";
import { loadAttemptReview } from "@/lib/review-data";
import { uuid } from "@/lib/validators";
import { formatMarks } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentResultPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const user = await requireStudent();
  const { attemptId } = await params;
  if (!uuid.safeParse(attemptId).success) notFound();
  const [own] = await db
    .select({ id: attempts.id })
    .from(attempts)
    .where(and(eq(attempts.id, attemptId), eq(attempts.studentId, user.id)));
  if (!own) notFound();

  const data = await loadAttemptReview(attemptId);
  if (!data) notFound();
  const { attempt, test } = data;

  const back = (
    <div className="text-sm">
      <Link href="/student" className="text-stone-500 hover:text-stone-800">← My tests</Link>
    </div>
  );

  // Correct answers are only shown once the tutor publishes results.
  if (!test.resultsPublished || attempt.status === "IN_PROGRESS") {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        {back}
        <Alert tone="info">Results for this test haven&apos;t been published yet.</Alert>
      </div>
    );
  }

  const pct = data.totalMarks > 0 ? Math.round((attempt.totalScore / data.totalMarks) * 100) : 0;
  const all = data.sections.flatMap((s) => s.questions.map((x) => x.question));
  const hasMcq = all.some((q) => q.type === "MCQ");
  const hasDsa = all.some((q) => q.type === "DSA");

  return (
    <div className="space-y-6">
      {back}
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-sage-600">Your result</div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">{test.title}</h1>
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-6 p-5 sm:p-6">
          <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
            <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="3" className="text-stone-100" />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={`${Math.max(0, Math.min(100, pct)) * 0.974} 100`}
                className="text-brand-600"
              />
            </svg>
            <span className="text-xl font-semibold tabular-nums text-stone-900">{pct}%</span>
          </div>
          <div>
            <div className="text-sm text-stone-500">Total score</div>
            <div className="text-3xl font-semibold tabular-nums text-stone-900">
              {formatMarks(attempt.totalScore)} <span className="text-lg font-normal text-stone-400">/ {formatMarks(data.totalMarks)}</span>
            </div>
            {hasDsa && !attempt.gradingComplete && <div className="mt-1 text-xs text-amber-700">Some coding answers are still being graded.</div>}
          </div>
          {hasMcq && hasDsa && (
            <div className="ml-auto grid grid-cols-2 gap-6 text-sm">
              <div>
                <div className="text-stone-500">MCQ</div>
                <div className="text-xl font-semibold tabular-nums text-stone-900">{formatMarks(attempt.mcqScore)}</div>
              </div>
              <div>
                <div className="text-stone-500">Coding</div>
                <div className="text-xl font-semibold tabular-nums text-stone-900">{formatMarks(attempt.dsaScore)}</div>
              </div>
            </div>
          )}
        </div>
      </Card>
      <AttemptReview data={data} mode="student" />
    </div>
  );
}
