import { Badge, Card, CardBody, CardHeader } from "@/components/ui";
import { Markdown } from "@/components/markdown";
import { McqOptions, ProblemStatement } from "@/components/test-player/question-views";
import type { AttemptReviewData } from "@/lib/review-data";
import { isDsaAnswerEmpty, scoreMcq } from "@/lib/scoring";
import { formatMarks } from "@/lib/utils";
import { CodeView } from "./code-view";
import { GradeForm } from "./grade-form";

/** Per-section, per-question review of an attempt. `mode="tutor"` shows the grading forms. */
export function AttemptReview({ data, mode }: { data: AttemptReviewData; mode: "tutor" | "student" }) {
  const finished = data.attempt.status !== "IN_PROGRESS";
  const single = data.sections.length === 1;
  return (
    <div className="space-y-6">
      {data.sections.map((s, si) => {
        const secScore = s.questions.reduce((sum, { question: q, answer: a }) => {
          if (q.type === "MCQ") return sum + (a?.autoScore ?? 0);
          return sum + (a?.tutorMarks ?? 0);
        }, 0);
        const secMax = s.questions.reduce((sum, x) => sum + x.question.marks, 0);
        return (
          <Card key={s.id}>
            <CardHeader className="flex items-center justify-between">
              <div className="font-semibold text-stone-900">{single ? "Answers" : `Section ${si + 1}: ${s.title}`}</div>
              {!single && (
                <div className="text-sm tabular-nums text-stone-600">
                  {formatMarks(secScore)} / {formatMarks(secMax)}
                </div>
              )}
            </CardHeader>
            <CardBody className="space-y-6">
              {s.questions.map(({ question: q, answer: a }, qi) => {
                if (q.type === "MCQ") {
                  const selected = a?.selectedOptionIds ?? [];
                  const score = a?.autoScore ?? (finished ? scoreMcq(q, selected) : null);
                  return (
                    <div key={q.id} className="space-y-3 border-b border-stone-100 pb-6 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm font-semibold text-stone-600">
                          Q{qi + 1} <Badge color="sage">MCQ</Badge>
                          {selected.length === 0 && <Badge>Not answered</Badge>}
                        </div>
                        <ScoreBadge score={score} max={q.marks} />
                      </div>
                      <Markdown className="prose-sm">{q.prompt}</Markdown>
                      <McqOptions
                        name={`${data.attempt.id}-${q.id}`}
                        options={q.options.filter((o) => o.text.trim())}
                        multiSelect={q.multiSelect}
                        selected={selected}
                        correctIds={q.correctOptionIds}
                      />
                      {q.negativeMarks > 0 && <div className="text-xs text-stone-500">Negative marking: −{formatMarks(q.negativeMarks)}</div>}
                    </div>
                  );
                }
                const empty = isDsaAnswerEmpty(a?.code);
                return (
                  <div key={q.id} className="space-y-3 border-b border-stone-100 pb-6 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-stone-600">
                        Q{qi + 1} <Badge color="sand">Coding</Badge>
                        {empty && <Badge>Not answered</Badge>}
                      </div>
                      <ScoreBadge score={empty ? 0 : (a?.tutorMarks ?? null)} max={q.marks} pendingLabel="Needs grading" />
                    </div>
                    <details className="rounded-lg border border-stone-200 bg-stone-50 p-4" open={mode === "student"}>
                      <summary className="cursor-pointer text-sm font-medium text-stone-700">Problem: {q.title || "Untitled"}</summary>
                      <div className="mt-4">
                        <ProblemStatement title={q.title} prompt={q.prompt} examples={q.examples} constraints={q.constraints} marks={q.marks} />
                      </div>
                    </details>
                    {empty ? (
                      <div className="rounded-lg border border-dashed border-stone-300 p-4 text-sm text-stone-500">No code written.</div>
                    ) : (
                      <CodeView code={a!.code} language={a!.language} />
                    )}
                    {mode === "tutor" && !empty && finished && (
                      <GradeForm
                        attemptId={data.attempt.id}
                        questionId={q.id}
                        maxMarks={q.marks}
                        initialMarks={a?.tutorMarks ?? null}
                        initialFeedback={a?.tutorFeedback ?? ""}
                      />
                    )}
                    {mode === "student" && a?.tutorFeedback && (
                      <div className="rounded-lg border border-brand-200 bg-brand-50 p-4 text-sm">
                        <div className="mb-1 font-medium text-brand-900">Tutor feedback</div>
                        <div className="whitespace-pre-wrap text-brand-900">{a.tutorFeedback}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </CardBody>
          </Card>
        );
      })}
    </div>
  );
}

function ScoreBadge({ score, max, pendingLabel = "–" }: { score: number | null; max: number; pendingLabel?: string }) {
  if (score == null) return <Badge color="amber">{pendingLabel}</Badge>;
  const color = score >= max ? "green" : score > 0 ? "sage" : score < 0 ? "red" : "neutral";
  return (
    <Badge color={color}>
      {formatMarks(score)} / {formatMarks(max)}
    </Badge>
  );
}
