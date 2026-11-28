"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Clock, Code2, ListChecks, MoreHorizontal, Trash2 } from "lucide-react";
import { addQuestion, deleteSection, moveSection, updateSection } from "@/actions/tests";
import { Badge, Button, Card, Input, Skeleton } from "@/components/ui";
import {
  ConfirmButton,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/overlays";
import { useAction } from "@/components/use-action";
import type { Question, Section } from "@/db/schema";
import { allowsType, type TestType } from "@/lib/test-shape";
import { cn, formatMarks } from "@/lib/utils";
import { QuestionEditor } from "./question-editors";

export function SectionCard({
  section,
  index,
  count,
  questions,
  readOnly,
  testType,
}: {
  section: Section;
  index: number;
  count: number;
  questions: Question[];
  readOnly: boolean;
  testType: TestType;
}) {
  const single = count === 1;
  const { run, pending } = useAction();
  const adder = useAction();
  const [adding, setAdding] = useState<null | "MCQ" | "DSA">(null);
  const [title, setTitle] = useState(section.title);
  const [timed, setTimed] = useState(section.durationMinutes != null);
  const [minutes, setMinutes] = useState(String(section.durationMinutes ?? 30));
  const dirty = title !== section.title || (timed ? Number(minutes) : null) !== section.durationMinutes;
  const total = questions.reduce((s, q) => s + q.marks, 0);

  // The question that was just added opens automatically.
  const [lastCount] = useState(questions.length);
  const newestId = questions.length > lastCount ? questions[questions.length - 1]?.id : null;

  function add(type: "MCQ" | "DSA") {
    setAdding(type);
    adder.run(() => addQuestion(section.id, type), { onSuccess: () => setAdding(null), onError: () => setAdding(null) });
  }

  const canMcq = allowsType(testType, "MCQ");
  const canDsa = allowsType(testType, "DSA");

  return (
    <Card className="overflow-visible">
      {/* Header */}
      {single ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-stone-900">Questions</h2>
            <p className="text-xs text-stone-500">
              {questions.length} question{questions.length === 1 ? "" : "s"} · {formatMarks(total)} marks · uses the full test time
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 border-b border-stone-100 bg-stone-50/50 px-5 py-4">
          <Badge color="brand">Section {index + 1}</Badge>
          <fieldset disabled={readOnly} className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 min-w-[180px] flex-1 font-medium" aria-label="Section title" />
            <label className="flex h-9 items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-700">
              <Clock className="h-4 w-4 text-stone-400" />
              <input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} className="h-4 w-4 accent-brand-600" />
              Fixed time
              {timed && (
                <>
                  <input
                    type="number"
                    min={1}
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                    className="w-14 rounded-md border border-stone-200 px-1.5 py-0.5 text-center tabular-nums focus:border-brand-500 focus:outline-none"
                    aria-label="Section minutes"
                  />
                  <span className="text-stone-500">min</span>
                </>
              )}
            </label>
            {!readOnly && dirty && (
              <Button
                type="button"
                size="sm"
                loading={pending}
                onClick={() => run(() => updateSection(section.id, { title, durationMinutes: timed ? Number(minutes) : null }), { successMessage: "Section saved" })}
              >
                Save
              </Button>
            )}
          </fieldset>
          <span className="text-xs text-stone-500">
            {questions.length} Q · {formatMarks(total)} marks
          </span>
          {!readOnly && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="px-2" aria-label="Section actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem disabled={index === 0} onSelect={() => run(() => moveSection(section.id, -1))}>
                  <ArrowUp className="h-4 w-4" /> Move section up
                </DropdownMenuItem>
                <DropdownMenuItem disabled={index === count - 1} onSelect={() => run(() => moveSection(section.id, 1))}>
                  <ArrowDown className="h-4 w-4" /> Move section down
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {!readOnly && (
            <ConfirmButton
              title={`Delete "${section.title}"?`}
              description={`This also deletes its ${questions.length} question${questions.length === 1 ? "" : "s"}.`}
              confirmLabel="Delete section"
              tone="danger"
              onConfirm={() => new Promise<void>((resolve) => run(() => deleteSection(section.id), { successMessage: "Section deleted", onSuccess: resolve, onError: resolve }))}
            >
              <Button variant="ghost" size="sm" className="px-2 text-stone-400 hover:text-rose-600" aria-label="Delete section">
                <Trash2 className="h-4 w-4" />
              </Button>
            </ConfirmButton>
          )}
        </div>
      )}

      {/* Questions */}
      <div className="space-y-3 p-4 sm:p-5">
        {questions.length === 0 && !adding && (
          <div className="rounded-xl border border-dashed border-stone-300 px-4 py-8 text-center text-sm text-stone-500">
            No questions yet. Add your first one below.
          </div>
        )}
        {questions.map((q, i) => (
          <QuestionEditor key={q.id} q={q} index={i} count={questions.length} readOnly={readOnly} defaultOpen={q.id === newestId} />
        ))}
        {adding && (
          <div className="flex items-center gap-3 rounded-xl border border-stone-200 px-4 py-3">
            <Skeleton className="h-8 w-8" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-3 w-1/4" />
            </div>
          </div>
        )}
        {!readOnly && (
          <div className={cn("flex flex-wrap gap-2", questions.length > 0 && "pt-1")}>
            {canMcq && (
              <Button type="button" variant="soft" onClick={() => add("MCQ")} disabled={adder.pending}>
                <ListChecks className="h-4 w-4" /> Add MCQ
              </Button>
            )}
            {canDsa && (
              <Button type="button" variant="soft" onClick={() => add("DSA")} disabled={adder.pending}>
                <Code2 className="h-4 w-4" /> Add coding problem
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
