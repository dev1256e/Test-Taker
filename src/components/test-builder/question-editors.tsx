"use client";

import { useState } from "react";
import { AlertCircle, ArrowDown, ArrowUp, ChevronDown, Code2, Eye, ListChecks, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react";
import { deleteQuestion, moveQuestion, updateQuestion } from "@/actions/tests";
import { Badge, Button, Field, Input, Label, Textarea } from "@/components/ui";
import { ConfirmButton, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Select } from "@/components/ui/overlays";
import { Markdown } from "@/components/markdown";
import { useAction } from "@/components/use-action";
import type { Question } from "@/db/schema";
import { DEFAULT_STARTER, LANGUAGES, cn, formatMarks, newId } from "@/lib/utils";

type QProps = { q: Question; index: number; count: number; readOnly: boolean; defaultOpen?: boolean };

/** Very short summary of a question for its collapsed card. */
function summary(q: Question): string {
  const src = q.type === "DSA" ? q.title || q.prompt : q.prompt;
  const line = src.replace(/[#*_`>]/g, "").split("\n").find((l) => l.trim()) ?? "";
  return line.trim().slice(0, 140) || (q.type === "DSA" ? "Untitled problem" : "Empty question");
}

function problemsOf(q: Question): string[] {
  const p: string[] = [];
  if (q.type === "MCQ") {
    if (!q.prompt.trim()) p.push("question text");
    if (q.options.filter((o) => o.text.trim()).length < 2) p.push("at least 2 options");
    if (!q.correctOptionIds.length) p.push("correct answer");
  } else {
    if (!q.title.trim()) p.push("title");
    if (!q.prompt.trim()) p.push("statement");
  }
  return p;
}

function QuestionShell({
  q,
  index,
  count,
  readOnly,
  open,
  setOpen,
  dirty,
  children,
}: QProps & { open: boolean; setOpen: (o: boolean) => void; dirty: boolean; children: React.ReactNode }) {
  const { run, pending } = useAction();
  const missing = problemsOf(q);
  const Icon = q.type === "MCQ" ? ListChecks : Code2;
  return (
    <div className={cn("rounded-xl border bg-white transition-shadow", open ? "border-brand-200 shadow-card" : "border-stone-200 hover:border-stone-300")}>
      <div className="flex items-center gap-3 px-4 py-3">
        <button type="button" onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={open}>
          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold", q.type === "MCQ" ? "bg-sage-100 text-sage-800" : "bg-sand-100 text-sand-800")}>
            {index + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <Icon className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              <span className="truncate text-sm font-medium text-stone-900">{summary(q)}</span>
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <span>{q.type === "MCQ" ? (q.multiSelect ? "MCQ · multiple correct" : "MCQ · single correct") : "Coding"}</span>
              <span>·</span>
              <span>
                {formatMarks(q.marks)} mark{q.marks === 1 ? "" : "s"}
                {q.negativeMarks > 0 && <span className="text-rose-600"> / −{formatMarks(q.negativeMarks)}</span>}
              </span>
              {missing.length > 0 && (
                <span className="flex items-center gap-1 text-amber-700">
                  <AlertCircle className="h-3.5 w-3.5" /> needs {missing.join(", ")}
                </span>
              )}
              {dirty && <Badge color="amber">Unsaved</Badge>}
            </span>
          </span>
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-stone-400 transition-transform", open && "rotate-180")} />
        </button>
        {!readOnly && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="px-2" aria-label="Question actions" loading={pending}>
                {!pending && <MoreHorizontal className="h-4 w-4" />}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem disabled={index === 0} onSelect={() => run(() => moveQuestion(q.id, -1))}>
                <ArrowUp className="h-4 w-4" /> Move up
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index === count - 1} onSelect={() => run(() => moveQuestion(q.id, 1))}>
                <ArrowDown className="h-4 w-4" /> Move down
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {!readOnly && (
          <ConfirmButton
            title="Delete this question?"
            description="This can't be undone."
            confirmLabel="Delete"
            tone="danger"
            onConfirm={() => new Promise<void>((resolve) => { run(() => deleteQuestion(q.id), { successMessage: "Question deleted", onSuccess: resolve, onError: resolve }); })}
          >
            <Button variant="ghost" size="sm" className="px-2 text-stone-400 hover:text-rose-600" aria-label="Delete question">
              <Trash2 className="h-4 w-4" />
            </Button>
          </ConfirmButton>
        )}
      </div>
      {open && <div className="animate-fade-in border-t border-stone-100">{children}</div>}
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
      <div className="mb-1.5 flex items-center justify-between">
        <Label className="mb-0">{label}</Label>
        <button type="button" className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-sage-700 hover:bg-sage-50" onClick={() => setPreview((p) => !p)}>
          {preview ? <Pencil className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
          {preview ? "Edit" : "Preview"}
        </button>
      </div>
      {preview ? (
        <div className="min-h-[80px] rounded-lg border border-stone-200 bg-surface p-3">
          <Markdown className="prose-sm">{value || "_Nothing yet_"}</Markdown>
        </div>
      ) : (
        <Textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} placeholder={placeholder} className="font-mono text-[13px]" />
      )}
    </div>
  );
}

function SaveBar({ dirty, pending, onSave, readOnly }: { dirty: boolean; pending: boolean; onSave: () => void; readOnly: boolean }) {
  if (readOnly) return null;
  return (
    <div className="flex items-center justify-end gap-3 rounded-b-xl border-t border-stone-100 bg-stone-50/60 px-4 py-3">
      {dirty && !pending && <span className="text-xs text-amber-700">You have unsaved changes</span>}
      <Button type="button" size="sm" onClick={onSave} loading={pending} disabled={!dirty}>
        {dirty ? "Save question" : "Saved"}
      </Button>
    </div>
  );
}

// ---------------- MCQ ----------------

export function McqEditor(props: QProps) {
  const { q, readOnly } = props;
  const { run, pending } = useAction();
  const [open, setOpen] = useState(props.defaultOpen ?? false);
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
      { onSuccess: () => setDirty(false), successMessage: "Question saved" },
    );
  }

  return (
    <QuestionShell {...props} open={open} setOpen={setOpen} dirty={dirty}>
      <fieldset disabled={readOnly} className="space-y-5 p-4">
        <MarkdownField label="Question" value={prompt} onChange={mark(setPrompt)} placeholder="What is the time complexity of binary search?" />
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <Label className="mb-0">Options</Label>
            <span className="text-xs text-stone-500">Tick the correct {multi ? "options" : "option"}</span>
          </div>
          <div className="space-y-2">
            {options.map((o, i) => {
              const isCorrect = correct.includes(o.id);
              return (
                <div key={o.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCorrect(o.id)}
                    aria-pressed={isCorrect}
                    title={isCorrect ? "Correct answer" : "Mark as correct"}
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-sm font-semibold transition-colors",
                      isCorrect ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-200 bg-white text-stone-500 hover:border-emerald-300",
                    )}
                  >
                    {String.fromCharCode(65 + i)}
                  </button>
                  <Input
                    value={o.text}
                    placeholder={`Option ${String.fromCharCode(65 + i)}`}
                    onChange={(e) => {
                      setDirty(true);
                      setOptions((os) => os.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)));
                    }}
                    className={cn(isCorrect && "border-emerald-300 bg-emerald-50/50")}
                  />
                  {!readOnly && options.length > 2 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="px-2"
                      aria-label="Remove option"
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
              );
            })}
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
          <Field label="Answer type">
            <Select
              value={multi ? "multi" : "single"}
              disabled={readOnly}
              onValueChange={(v) => {
                const m = v === "multi";
                setMulti(m);
                setDirty(true);
                if (!m) setCorrect((c) => c.slice(0, 1));
              }}
              options={[
                { value: "single", label: "Single correct" },
                { value: "multi", label: "Multiple correct" },
              ]}
            />
          </Field>
          <Field label="Marks">
            <Input type="number" min={0} step="0.25" value={marks} onChange={(e) => mark(setMarks)(e.target.value)} />
          </Field>
          <Field label="Negative marks" hint="Deducted for a wrong answer. 0 = none.">
            <Input type="number" min={0} step="0.25" value={neg} onChange={(e) => mark(setNeg)(e.target.value)} />
          </Field>
        </div>
        {multi && (
          <p className="rounded-lg bg-sand-50 px-3 py-2 text-xs text-sand-800">
            Multiple correct: full marks only for exactly the correct set. Any other selection gets the negative marks.
          </p>
        )}
      </fieldset>
      <SaveBar dirty={dirty} pending={pending} onSave={save} readOnly={readOnly} />
    </QuestionShell>
  );
}

// ---------------- DSA ----------------

export function DsaEditor(props: QProps) {
  const { q, readOnly } = props;
  const { run, pending } = useAction();
  const [open, setOpen] = useState(props.defaultOpen ?? false);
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
      { onSuccess: () => setDirty(false), successMessage: "Problem saved" },
    );
  }

  const d = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setDirty(true);
  };

  return (
    <QuestionShell {...props} open={open} setOpen={setOpen} dirty={dirty}>
      <fieldset disabled={readOnly} className="space-y-5 p-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Problem title" className="sm:col-span-3">
            <Input value={title} onChange={(e) => d(setTitle)(e.target.value)} placeholder="Two Sum" />
          </Field>
          <Field label="Marks">
            <Input type="number" min={0} step="0.5" value={marks} onChange={(e) => d(setMarks)(e.target.value)} />
          </Field>
        </div>
        <MarkdownField
          label="Problem statement"
          rows={6}
          value={prompt}
          onChange={d(setPrompt)}
          placeholder={"Given an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to `target`."}
        />
        <div>
          <Label>Examples</Label>
          <div className="space-y-3">
            {examples.map((ex, i) => (
              <div key={i} className="rounded-xl border border-stone-200 bg-surface p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-stone-600">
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
        <MarkdownField label="Constraints" rows={3} value={constraints} onChange={d(setConstraints)} placeholder={"- `2 <= nums.length <= 10^4`\n- Only one valid answer exists."} />
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <Label className="mb-0">Starter code (optional)</Label>
            <div className="flex rounded-lg bg-stone-100 p-0.5">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLang(l.id)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium",
                    lang === l.id ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800",
                  )}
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
          <p className="mt-1.5 text-xs text-stone-500">Leave empty to give students a basic template.</p>
        </div>
      </fieldset>
      <SaveBar dirty={dirty} pending={pending} onSave={save} readOnly={readOnly} />
    </QuestionShell>
  );
}

export function QuestionEditor(props: QProps) {
  return props.q.type === "MCQ" ? <McqEditor {...props} /> : <DsaEditor {...props} />;
}
