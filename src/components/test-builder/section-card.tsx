"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Code2, ListChecks, Trash2 } from "lucide-react";
import { addQuestion, deleteSection, moveSection, updateSection } from "@/actions/tests";
import { Alert, Button, Card, Input, Label } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { Question, Section } from "@/db/schema";
import { QuestionEditor } from "./question-editors";
import { formatMarks } from "@/lib/utils";

export function SectionCard({
  section,
  index,
  count,
  questions,
  readOnly,
}: {
  section: Section;
  index: number;
  count: number;
  questions: Question[];
  readOnly: boolean;
}) {
  const { run, pending, error } = useAction();
  const [title, setTitle] = useState(section.title);
  const [timed, setTimed] = useState(section.durationMinutes != null);
  const [minutes, setMinutes] = useState(String(section.durationMinutes ?? 30));
  const dirty =
    title !== section.title ||
    (timed ? Number(minutes) : null) !== section.durationMinutes;

  const total = questions.reduce((s, q) => s + q.marks, 0);

  return (
    <Card>
      <div className="flex flex-wrap items-end gap-3 border-b border-stone-100 bg-stone-50 px-5 py-4">
        <div className="w-full text-sm font-semibold text-stone-500 sm:w-auto sm:self-center">Section {index + 1}</div>
        <fieldset disabled={readOnly} className="flex flex-1 flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <Label>Section title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label>Section timer</Label>
            <div className="flex h-10 items-center gap-2">
              <label className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} className="h-4 w-4" />
                Fixed time
              </label>
              {timed && (
                <div className="flex items-center gap-1">
                  <Input type="number" min={1} className="w-20" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
                  <span className="text-sm text-stone-500">min</span>
                </div>
              )}
            </div>
          </div>
          {!readOnly && (
            <Button
              type="button"
              size="md"
              variant={dirty ? "primary" : "outline"}
              disabled={pending || !dirty}
              onClick={() => run(() => updateSection(section.id, { title, durationMinutes: timed ? Number(minutes) : null }))}
            >
              {dirty ? "Save section" : "Saved"}
            </Button>
          )}
        </fieldset>
        {!readOnly && (
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="sm" disabled={pending || index === 0} onClick={() => run(() => moveSection(section.id, -1))} title="Move section up">
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending || index === count - 1} onClick={() => run(() => moveSection(section.id, 1))} title="Move section down">
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              title="Delete section"
              onClick={() => confirm(`Delete "${section.title}" and all its questions?`) && run(() => deleteSection(section.id))}
            >
              <Trash2 className="h-4 w-4 text-rose-600" />
            </Button>
          </div>
        )}
      </div>
      <div className="px-5 pt-2 text-xs text-stone-500">
        {questions.length} question{questions.length === 1 ? "" : "s"} · {formatMarks(total)} marks ·{" "}
        {section.durationMinutes != null ? `${section.durationMinutes} min fixed` : "no fixed time (uses remaining test time)"}
      </div>
      {error && <Alert tone="error" className="mx-5 mt-3">{error}</Alert>}
      <div className="space-y-4 p-5">
        {questions.map((q, i) => (
          <QuestionEditor key={q.id} q={q} index={i} count={questions.length} readOnly={readOnly} />
        ))}
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => addQuestion(section.id, "MCQ"))}>
              <ListChecks className="h-4 w-4" /> Add MCQ
            </Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => addQuestion(section.id, "DSA"))}>
              <Code2 className="h-4 w-4" /> Add coding question
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
