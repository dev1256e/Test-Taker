import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Badge, Card, CardBody, CardHeader } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { AttemptReview } from "@/components/review/attempt-review";
import { requireTutor } from "@/lib/permissions";
import { loadAttemptReview } from "@/lib/review-data";
import { uuid } from "@/lib/validators";
import { formatMarks } from "@/lib/utils";

export const dynamic = "force-dynamic";

const EVENT_LABEL = {
  TAB_HIDDEN: "Left the tab/window",
  FULLSCREEN_EXIT: "Exited fullscreen",
  PASTE_BLOCKED: "Tried to paste",
  MULTI_TAB: "⚠ Test open in two tabs/devices",
  HEARTBEAT_MISSING: "⚠ Test page went silent (closed, offline or blocked)",
  LARGE_INSERT: "⚠ Large block of code appeared at once",
} as const;

export default async function GradeAttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  await requireTutor();
  const { attemptId } = await params;
  if (!uuid.safeParse(attemptId).success) notFound();
  const data = await loadAttemptReview(attemptId);
  if (!data) notFound();
  const { attempt, test, student, events } = data;
  const finished = attempt.status !== "IN_PROGRESS";
  const allQ = data.sections.flatMap((s) => s.questions.map((x) => x.question));
  const hasMcq = allQ.some((q) => q.type === "MCQ");
  const hasDsa = allQ.some((q) => q.type === "DSA");

  return (
    <div className="space-y-6">
      <div className="text-sm">
        <Link href={`/tutor/tests/${test.id}/results`} className="text-stone-500 hover:text-stone-800">
          ← {test.title}: results
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-semibold text-stone-900">{student?.name ?? student?.email}</h1>
            <div className="text-sm text-stone-500">{student?.email}</div>
          </div>
          {!finished && <Alert tone="info">This student is still writing the test. You can grade once it's submitted.</Alert>}
          <AttemptReview data={data} mode="tutor" />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card>
            <CardHeader className="font-medium">Score</CardHeader>
            <CardBody className="space-y-2 text-sm">
              {hasMcq && <Row label="MCQ (auto)" value={finished ? formatMarks(attempt.mcqScore) : "–"} />}
              {hasDsa && <Row label="Coding" value={finished ? formatMarks(attempt.dsaScore) : "–"} />}
              <div className="border-t border-stone-100 pt-2">
                <Row
                  label={<span className="font-semibold text-stone-900">Total</span>}
                  value={
                    <span className="text-lg font-semibold text-stone-900">
                      {finished ? formatMarks(attempt.totalScore) : "–"} / {formatMarks(data.totalMarks)}
                    </span>
                  }
                />
              </div>
              {finished &&
                (attempt.gradingComplete ? <Badge color="green">Grading complete</Badge> : <Badge color="amber">Coding answers need grading</Badge>)}
            </CardBody>
          </Card>
          <Card>
            <CardHeader className="font-medium">Attempt</CardHeader>
            <CardBody className="space-y-1.5 text-sm text-stone-600">
              <Row label="Status" value={attempt.status === "SUBMITTED" ? "Submitted" : attempt.status === "AUTO_SUBMITTED" ? "Auto-submitted" : "In progress"} />
              <Row label="Started" value={<LocalTime value={attempt.startedAt} />} />
              <Row label="Submitted" value={attempt.submittedAt ? <LocalTime value={attempt.submittedAt} /> : "–"} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader className="font-medium">Proctoring</CardHeader>
            <CardBody className="space-y-1.5 text-sm text-stone-600">
              <Row label="Tab/window switches" value={attempt.tabSwitchCount} />
              <Row label="Fullscreen exits" value={attempt.fullscreenExitCount} />
              <Row label="Blocked pastes" value={attempt.pasteBlockedCount} />
              <Row
                label="Integrity flags (server)"
                value={
                  attempt.serverFlagCount > 0 ? (
                    <span className="font-semibold text-rose-700">{attempt.serverFlagCount}</span>
                  ) : (
                    0
                  )
                }
              />
              <p className="pt-1 text-xs text-stone-400">
                Integrity flags are detected on the server: a second tab/device, the page going silent, or code appearing faster than typing.
              </p>
              {events.length > 0 && (
                <details className="pt-2">
                  <summary className="cursor-pointer text-xs text-brand-600">Event log ({events.length})</summary>
                  <ul className="mt-2 max-h-60 space-y-1 overflow-y-auto text-xs">
                    {events.map((e) => (
                      <li key={e.id} className="flex justify-between gap-2">
                        <span>{EVENT_LABEL[e.type]}</span>
                        <LocalTime value={e.at} className="text-stone-400" />
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <span className="text-right tabular-nums">{value}</span>
    </div>
  );
}
