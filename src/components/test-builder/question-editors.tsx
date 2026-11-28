"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, Pencil, Plus, Trash2, X } from "lucide-react";
import { deleteQuestion, moveQuestion, updateQuestion } from "@/actions/tests";
import { Alert, Badge, Button, Input, Label, Textarea } from "@/components/ui";
import { Markdown } from "@/components/markdown";
import { useAction } from "@/components/use-action";
import type { Question } from "@/db/schema";
import { DEFAULT_STARTER, LANGUAGES, cn, newId } from "@/lib/utils";

type QProps = { q: Question; index: number; count: number; readOnly: boolean };

function QuestionToolbar({ q, index, count, readOnly, label }: QProps & { label: React.ReactNode }) {
  const { run, pending } = useAction();
  return (
    <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-4 py-2">
      <div className="flex items-center gap-2 text-sm font-medium text-stone-700">
        <span>Q{index + 1}</span>
        {label}
      </div>
      {!readOnly && (
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="sm" disabled={pending || index === 0} onClick={() => run(() => moveQuestion(q.id, -1))} title="Move up">
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={pending || index === count - 1} onClick={() => run(() => moveQuestion(q.id, 1))} title="Move down">
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            title="Delete question"
            onClick={() => confirm("Delete this question?") && run(() => deleteQuestion(q.id))}
          >
            <Trash2 className="h-4 w-4 text-rose-600" />
          </Button>
        </div>
      )}
    </div>
  );
}

function MarkdownField({
  label,
  value,
  onChange,
  rows = 4,
  disabled,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [preview, setPreview] = useState(false);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <Label className="mb-0">{label}</Label>
        <button type="button" className="flex items-center gap-1 text-xs text-brand-600 hover:underline" onClick={() => setPreview((p) => !p)}>
          {preview ? <Pencil className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
          {preview ? "Edit" : "Preview"}
        </button>
      </div>
      {preview ? (
        <div className="min-h-[80px] rounded-lg border border-stone-200 bg-stone-50 p-3">
          <Markdown>{value || "_Nothing yet_"}</Markdown>
        </div>
      ) : (
        <Textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} placeholder={placeholder} className="font-mono text-[13px]" />
      )}
    </div>
  );
}

function SaveBar({ dirty, pending, error, onSave, readOnly }: { dirty: boolean; pending: boolean; error: string | null; onSave: () => void; readOnly: boolean }) {
  if (readOnly) return null;
  return (
    <div className="flex items-center gap-3 border-t border-stone-100 px-4 py-3">
      <Button type="button" size="sm" onClick={onSave} disabled={pending || !dirty}>
        {pending ? "Saving…" : dirty ? "Save question" : "Saved"}
      </Button>
      {dirty && !pending && <span className="text-xs text-amber-600">Unsaved changes</span>}
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
}

// ---------------- MCQ ----------------

export function McqEditor(props: QProps) {
  const { q, readOnly } = props;
  const { run, pending, error } = useAction();
  const [prompt, setPrompt] = useState(q.prompt);
  const [marks, setMarks] = useState(String(q.marks));
  const [neg, setNeg] = useState(String(q.negativeMarks));
  const [multi, setMulti] = useState(q.multiSelect);
  const [options, setOptions] = useState(q.options.length ? q.options : [{ id: newId(), text: "" }]);
  const [correct, setCorrect] = useState<string[]>(q.correctOptionIds);
  const [dirty, setDirty] = useState(false);

  const mark = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setDirty(true);
  };

  function toggleCorrect(id: string) {
    setDirty(true);
    setCorrect((c) => (multi ? (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]) : [id]));
  }

  function save() {
    run(
      () =>
        updateQuestion(q.id, {
          type: "MCQ",
          prompt,
          marks: Number(marks),
          negativeMarks: Number(neg || 0),
          multiSelect: multi,
          options,
          correctOptionIds: correct,
        }),
      { onSuccess: () => setDirty(false) },
    );
  }

  return (
    <div className="rounded-lg border border-stone-200 bg-white">
      <QuestionToolbar
        {...props}
        label={
          <>
            <Badge color="sage">MCQ</Badge>
            <Badge>{multi ? "Multiple correct" : "Single correct"}</Badge>
          </>
        }
      />
      <fieldset disabled={readOnly} className="space-y-4 p-4">
        <MarkdownField label="Question (Markdown)" value={prompt} onChange={mark(setPrompt)} placeholder="What is the time complexity of binary search?" />
        <div>
          <Label>Options (tick the correct {multi ? "ones" : "one"})</Label>
          <div className="space-y-2">
            {options.map((o, i) => (
              <div key={o.id} className="flex items-center gap-2">
                <input
                  type={multi ? "checkbox" : "radio"}
                  name={`correct-${q.id}`}
                  checked={correct.includes(o.id)}
                  onChange={() => toggleCorrect(o.id)}
                  className="h-4 w-4 accent-emerald-600"
                  title="Correct answer"
                />
                <span className="w-5 text-sm text-stone-500">{String.fromCharCode(65 + i)}.</span>
                <Input
                  value={o.text}
                  placeholder={`Option ${String.fromCharCode(65 + i)}`}
                  onChange={(e) => {
                    setDirty(true);
                    setOptions((os) => os.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)));
                  }}
                  className={cn(correct.includes(o.id) && "border-emerald-400 bg-emerald-50")}
                />
                {!readOnly && options.length > 2 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setDirty(true);
                      setOptions((os) => os.filter((x) => x.id !== o.id));
                      setCorrect((c) => c.filter((x) => x !== o.id));
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          {!readOnly && options.length < 10 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-2"
              onClick={() => {
                setDirty(true);
                setOptions((os) => [...os, { id: newId(), text: "" }]);
              }}
            >
              <Plus className="h-4 w-4" /> Add option
            </Button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <Label>Marks</Label>
            <Input type="number" min={0} step="0.25" value={marks} onChange={(e) => mark(setMarks)(e.target.value)} />
          </div>
          <div>
            <Label>Negative marks (wrong answer)</Label>
            <Input type="number" min={0} step="0.25" value={neg} onChange={(e) => mark(setNeg)(e.target.value)} />
          </div>
          <div>
            <Label>Answer type</Label>
            <select
              className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
              value={multi ? "multi" : "single"}
              onChange={(e) => {
                const m = e.target.value === "multi";
                setMulti(m);
                setDirty(true);
                if (!m) setCorrect((c) => c.slice(0, 1));
              }}
            >
              <option value="single">Single correct</option>
              <option value="multi">Multiple correct</option>
            </select>
          </div>
        </div>
        {multi && (
          <p className="text-xs text-stone-500">
            Multiple correct: students get full marks only if they pick exactly the correct set. Any other selection gets the negative marks.
          </p>
        )}
      </fieldset>
      <SaveBar dirty={dirty} pending={pending} error={error} onSave={save} readOnly={readOnly} />
    </div>
  );
}

// ---------------- DSA ----------------

export function DsaEditor(props: QProps) {
  const { q, readOnly } = props;
  const { run, pending, error } = useAction();
  const [title, setTitle] = useState(q.title);
  const [prompt, setPrompt] = useState(q.prompt);
  const [constraints, setConstraints] = useState(q.constraints);
  const [marks, setMarks] = useState(String(q.marks));
  const [examples, setExamples] = useState(q.examples);
  const [starter, setStarter] = useState(q.starterCode);
  const [lang, setLang] = useState<"cpp" | "java" | "python">("cpp");
  const [dirty, setDirty] = useState(false);

  function save() {
    run(
      () =>
        updateQuestion(q.id, {
          type: "DSA",
          title,
          prompt,
          constraints,
          marks: Number(marks),
          examples: examples.map((e) => ({ input: e.input, output: e.output, explanation: e.explanation || undefined })),
          starterCode: starter,
        }),
      { onSuccess: () => setDirty(false) },
    );
  }

  const d = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setDirty(true);
  };

  return (
    <div className="rounded-lg border border-stone-200 bg-white">
      <QuestionToolbar {...props} label={<Badge color="sand">Coding (DSA)</Badge>} />
      <fieldset disabled={readOnly} className="space-y-4 p-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="sm:col-span-3">
            <Label>Problem title</Label>
            <Input value={title} onChange={(e) => d(setTitle)(e.target.value)} placeholder="Two Sum" />
          </div>
          <div>
            <Label>Marks</Label>
            <Input type="number" min={0} step="0.5" value={marks} onChange={(e) => d(setMarks)(e.target.value)} />
          </div>
        </div>
        <MarkdownField
          label="Problem statement (Markdown)"
          rows={6}
          value={prompt}
          onChange={d(setPrompt)}
          placeholder={"Given an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to `target`."}
        />
        <div>
          <Label>Examples</Label>
          <div className="space-y-3">
            {examples.map((ex, i) => (
              <div key={i} className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-stone-600">
                  Example {i + 1}
                  {!readOnly && (
                    <button type="button" className="text-rose-600 hover:underline" onClick={() => d(setExamples)(examples.filter((_, j) => j !== i))}>
                      Remove
                    </button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Textarea
                    rows={2}
                    className="font-mono text-[13px]"
                    placeholder="Input: nums = [2,7,11,15], target = 9"
                    value={ex.input}
                    onChange={(e) => d(setExamples)(examples.map((x, j) => (j === i ? { ...x, input: e.target.value } : x)))}
                  />
                  <Textarea
                    rows={2}
                    className="font-mono text-[13px]"
                    placeholder="Output: [0,1]"
                    value={ex.output}
                    onChange={(e) => d(setExamples)(examples.map((x, j) => (j === i ? { ...x, output: e.target.value } : x)))}
                  />
                </div>
                <Input
                  className="mt-2"
                  placeholder="Explanation (optional)"
                  value={ex.explanation ?? ""}
                  onChange={(e) => d(setExamples)(examples.map((x, j) => (j === i ? { ...x, explanation: e.target.value } : x)))}
                />
              </div>
            ))}
          </div>
          {!readOnly && examples.length < 10 && (
            <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => d(setExamples)([...examples, { input: "", output: "" }])}>
              <Plus className="h-4 w-4" /> Add example
            </Button>
          )}
        </div>
        <MarkdownField label="Constraints (Markdown)" rows={3} value={constraints} onChange={d(setConstraints)} placeholder={"- `2 <= nums.length <= 10^4`\n- Only one valid answer exists."} />
        <div>
          <div className="mb-1 flex items-center justify-between">
            <Label className="mb-0">Starter code (optional, per language)</Label>
            <div className="flex gap-1">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLang(l.id)}
                  className={cn("rounded px-2 py-0.5 text-xs", lang === l.id ? "bg-stone-800 text-white" : "bg-stone-100 text-stone-600")}
                >
                  {l.label}
                  {starter[l.id]?.trim() ? " ✓" : ""}
                </button>
              ))}
            </div>
          </div>
          <Textarea
            rows={6}
            className="font-mono text-[13px]"
            value={starter[lang] ?? ""}
            placeholder={DEFAULT_STARTER[lang]}
            onChange={(e) => d(setStarter)({ ...starter, [lang]: e.target.value })}
          />
          <p className="mt-1 text-xs text-stone-500">If you leave this empty, students see a basic template.</p>
        </div>
      </fieldset>
      <SaveBar dirty={dirty} pending={pending} error={error} onSave={save} readOnly={readOnly} />
    </div>
  );
}

export function QuestionEditor(props: QProps) {
  return props.q.type === "MCQ" ? <McqEditor {...props} /> : <DsaEditor {...props} />;
}

export function ErrorNote({ error }: { error: string | null }) {
  return error ? <Alert tone="error">{error}</Alert> : null;
}
