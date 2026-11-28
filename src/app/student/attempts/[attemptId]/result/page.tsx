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

  return (
    <div className="space-y-6">
      {back}
      <div>
        <h1 className="text-2xl font-semibold text-stone-900">{test.title}</h1>
        <div className="text-sm text-stone-500">Your result</div>
      </div>
      <Card className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4 sm:p-6">
        <div>
          <div className="text-xs uppercase tracking-wide text-stone-500">Total</div>
          <div className="mt-1 text-3xl font-semibold text-stone-900">
            {formatMarks(attempt.totalScore)} <span className="text-base font-normal text-stone-500">/ {formatMarks(data.totalMarks)}</span>
          </div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wide text-stone-500">Percentage</div>
          <div className="mt-1 text-3xl font-semibold text-stone-900">{pct}%</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wide text-stone-500">MCQ</div>
          <div className="mt-1 text-xl font-semibold text-stone-900">{formatMarks(attempt.mcqScore)}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wide text-stone-500">Coding</div>
          <div className="mt-1 text-xl font-semibold text-stone-900">
            {formatMarks(attempt.dsaScore)}
            {!attempt.gradingComplete && <span className="ml-2 text-xs font-normal text-amber-600">(some answers still being graded)</span>}
          </div>
        </div>
      </Card>
      <AttemptReview data={data} mode="student" />
    </div>
  );
}
