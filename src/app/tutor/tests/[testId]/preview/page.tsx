import { Alert, Badge, Card, CardBody, CardHeader, EmptyState } from "@/components/ui";
import { Markdown } from "@/components/markdown";
import { McqOptions, MarksBadge, ProblemStatement } from "@/components/test-player/question-views";
import { CodeView } from "@/components/review/code-view";
import { loadFullTest } from "@/lib/loaders";
import { buildInstructionContext, resolveInstructions } from "@/lib/instructions";
import { DEFAULT_STARTER, formatMarks } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ testId: string }>;
  searchParams: Promise<{ answers?: string }>;
}) {
  const { testId } = await params;
  const { answers } = await searchParams;
  const showAnswers = answers === "1";
  const { test, sections, questions } = await loadFullTest(testId);
  const groups = resolveInstructions(test.instructionPoints, buildInstructionContext(test.durationMinutes, sections, questions));
  let n = 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Alert tone="info" className="flex-1">
          This is how students will see each question. During the real test they see one section at a time, in order.
        </Alert>
        <a
          href={showAnswers ? "?" : "?answers=1"}
          className="text-sm font-medium text-brand-600 hover:underline"
        >
          {showAnswers ? "Hide correct answers" : "Show correct answers"}
        </a>
      </div>

      {(groups.length > 0 || test.instructions.trim()) && (
        <Card>
          <CardHeader className="font-semibold">Instructions students will see</CardHeader>
          <CardBody className="space-y-4">
            {groups.map((g) => (
              <section key={g.group}>
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-sage-700">{g.label}</h3>
                <ol className="space-y-1.5">
                  {g.items.map((t) => (
                    <li key={t} className="flex gap-3 text-sm text-stone-700">
                      <span className="w-5 shrink-0 text-right tabular-nums text-stone-400">{++n}.</span>
                      <Markdown className="prose-sm prose-p:my-0">{t}</Markdown>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            {test.instructions.trim() && (
              <div className="rounded-xl bg-sand-50 p-4">
                <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-sand-700">Your note</div>
                <Markdown className="prose-sm">{test.instructions}</Markdown>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {sections.length === 0 && <EmptyState>No sections yet.</EmptyState>}

      {sections.map((s, si) => (
        <Card key={s.id}>
          <CardHeader className="flex items-center justify-between">
            <div className="font-semibold">{sections.length === 1 ? "Questions" : `Section ${si + 1}: ${s.title}`}</div>
            <div className="flex items-center gap-2 text-sm text-stone-500">
              {sections.length > 1 && (s.durationMinutes != null ? <Badge color="sage">{s.durationMinutes} min</Badge> : <Badge>No fixed time</Badge>)}
              {formatMarks(s.questions.reduce((a, q) => a + q.marks, 0))} marks
            </div>
          </CardHeader>
          <CardBody className="space-y-8">
            {s.questions.length === 0 && <div className="text-sm text-stone-500">No questions in this section.</div>}
            {s.questions.map((q, qi) =>
              q.type === "MCQ" ? (
                <div key={q.id} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold text-stone-500">Question {qi + 1}</div>
                    <MarksBadge marks={q.marks} negativeMarks={q.negativeMarks} />
                  </div>
                  <Markdown>{q.prompt || "_Empty question_"}</Markdown>
                  <McqOptions
                    name={`pv-${q.id}`}
                    options={q.options.filter((o) => o.text.trim())}
                    multiSelect={q.multiSelect}
                    selected={[]}
                    correctIds={showAnswers ? q.correctOptionIds : undefined}
                  />
                </div>
              ) : (
                <div key={q.id} className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-lg border border-stone-200 p-5">
                    <ProblemStatement index={qi} title={q.title} prompt={q.prompt} examples={q.examples} constraints={q.constraints} marks={q.marks} />
                  </div>
                  <div>
                    <CodeView code={q.starterCode.cpp?.trim() ? q.starterCode.cpp : DEFAULT_STARTER.cpp} language="cpp" />
                    <p className="mt-2 text-xs text-stone-500">Students can switch between C++, Java and Python. Code isn&apos;t run.</p>
                  </div>
                </div>
              ),
            )}
          </CardBody>
        </Card>
      ))}
    </div>
  );
}
