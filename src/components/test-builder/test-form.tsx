"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { CalendarClock, Code2, FileText, Layers, ListChecks, Save } from "lucide-react";
import { createTest, updateTest } from "@/actions/tests";
import { Alert, Button, Card, CardBody, CardHeader, CardTitle, Field, Input } from "@/components/ui";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { DurationPicker } from "@/components/ui/duration-picker";
import { useAction } from "@/components/use-action";
import { InstructionPicker } from "./instruction-picker";
import { buildInstructionContext, defaultPresetFor, presetPoints, type InstructionContext } from "@/lib/instructions";
import { TEST_TYPES, type TestType } from "@/lib/test-shape";
import { cn, formatDuration } from "@/lib/utils";

type Initial = {
  id?: string;
  title: string;
  description: string;
  instructions: string;
  testType: TestType;
  instructionPreset: string;
  instructionPoints: string[];
  durationMinutes: number;
  windowStart: string | null;
  windowEnd: string | null;
};

const TYPE_ICONS = { MIXED: Layers, MCQ: ListChecks, DSA: Code2 } as const;

export function TestForm({
  initial,
  disabled = false,
  previewCtx,
}: {
  initial?: Initial;
  disabled?: boolean;
  /** Built from the test's real questions (edit mode). New tests get a typical example. */
  previewCtx?: InstructionContext;
}) {
  const { run, pending, error } = useAction();
  const isEdit = !!initial?.id;
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [testType, setTestType] = useState<TestType>(initial?.testType ?? "MIXED");
  const [preset, setPreset] = useState(initial?.instructionPreset ?? "standard");
  const [points, setPoints] = useState<string[]>(initial?.instructionPoints?.length ? initial.instructionPoints : presetPoints("standard"));
  const [notes, setNotes] = useState(initial?.instructions ?? "");
  const [duration, setDuration] = useState(initial?.durationMinutes ?? 60);
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);

  // Dates are in the browser's timezone, so fill them after mount.
  useEffect(() => {
    if (initial?.windowStart && initial.windowEnd) {
      setStart(new Date(initial.windowStart));
      setEnd(new Date(initial.windowEnd));
    } else {
      const s = new Date();
      s.setMinutes(0, 0, 0);
      s.setHours(s.getHours() + 1);
      setStart(s);
      setEnd(new Date(s.getTime() + 2 * 3600_000));
    }
  }, [initial?.windowStart, initial?.windowEnd]);

  function pickType(t: TestType) {
    setTestType(t);
    if (!isEdit) {
      const p = defaultPresetFor(t);
      setPreset(p);
      setPoints(presetPoints(p));
    }
  }

  // Preview with the real questions when editing; otherwise a typical test of the chosen type.
  const ctx = useMemo<InstructionContext>(() => {
    if (previewCtx) return { ...previewCtx, durationMinutes: duration };
    const qs =
      testType === "DSA"
        ? [{ type: "DSA" as const, marks: 10, negativeMarks: 0, multiSelect: false }]
        : testType === "MCQ"
          ? [{ type: "MCQ" as const, marks: 4, negativeMarks: 1, multiSelect: false }, { type: "MCQ" as const, marks: 4, negativeMarks: 1, multiSelect: true }]
          : [
              { type: "MCQ" as const, marks: 4, negativeMarks: 1, multiSelect: false },
              { type: "DSA" as const, marks: 10, negativeMarks: 0, multiSelect: false },
            ];
    const secs = testType === "MIXED" ? [{ id: "a", durationMinutes: 30 }, { id: "b", durationMinutes: null }] : [{ id: "a", durationMinutes: null }];
    return buildInstructionContext(duration, secs, qs);
  }, [previewCtx, duration, testType]);

  const windowMinutes = start && end ? Math.round((end.getTime() - start.getTime()) / 60000) : 0;
  const windowProblem =
    start && end && end <= start
      ? "The window must close after it opens."
      : start && end && windowMinutes < duration
        ? `The window (${formatDuration(Math.max(0, windowMinutes))}) is shorter than the test duration.`
        : null;
  const latestFullStart = start && end && !windowProblem ? new Date(end.getTime() - duration * 60000) : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!start || !end) return;
    const payload = {
      title,
      description,
      instructions: notes,
      testType,
      instructionPreset: preset,
      instructionPoints: points,
      durationMinutes: duration,
      windowStart: start.toISOString(),
      windowEnd: end.toISOString(),
    };
    if (initial?.id) {
      const id = initial.id;
      run(() => updateTest(id, payload), { successMessage: "Test details saved" });
    } else {
      run(() => createTest(payload));
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset disabled={disabled} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-sage-600" /> Basics
            </CardTitle>
          </CardHeader>
          <CardBody className="space-y-4">
            <Field label="Test title" htmlFor="title">
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Weekly Test 3: Arrays & Aptitude" required />
            </Field>
            <Field label="Short description" htmlFor="desc" hint="Optional. Shown to students on their dashboard.">
              <Input id="desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Topics covered, chapter, etc." />
            </Field>
            <div>
              <div className="mb-1.5 text-sm font-medium text-stone-700">Test type</div>
              <div className="grid gap-3 sm:grid-cols-3">
                {TEST_TYPES.map((t) => {
                  const Icon = TYPE_ICONS[t.id];
                  const active = testType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => pickType(t.id)}
                      aria-pressed={active}
                      className={cn(
                        "flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all",
                        active
                          ? "border-brand-600 bg-brand-50/60 ring-2 ring-brand-600/15"
                          : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50",
                      )}
                    >
                      <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", active ? "bg-brand-600 text-white" : "bg-stone-100 text-stone-600")}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="font-semibold text-stone-900">{t.label}</span>
                      <span className="text-xs leading-relaxed text-stone-500">{t.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-sage-600" /> Schedule
            </CardTitle>
          </CardHeader>
          <CardBody className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Window opens" htmlFor="ws">
                <DateTimePicker id="ws" value={start} onChange={(d) => {
                  // keep the window length when moving the start
                  if (start && end) setEnd(new Date(d.getTime() + (end.getTime() - start.getTime())));
                  setStart(d);
                }} disabled={disabled} />
              </Field>
              <Field label="Window closes" htmlFor="we">
                <DateTimePicker id="we" value={end} onChange={setEnd} disabled={disabled} minDate={start ?? undefined} />
              </Field>
            </div>
            <Field label="Test duration" hint="Each student gets this much time from the moment they start.">
              <DurationPicker value={duration} onChange={setDuration} disabled={disabled} />
            </Field>
            {windowProblem ? (
              <Alert tone="warning">{windowProblem}</Alert>
            ) : (
              latestFullStart && (
                <div className="rounded-xl bg-sage-50 px-4 py-3 text-sm text-sage-900">
                  Students can start between <b>{format(start!, "d MMM, h:mm a")}</b> and <b>{format(end!, "d MMM, h:mm a")}</b>. To get the full{" "}
                  {formatDuration(duration)}, they must start by <b>{format(latestFullStart, "h:mm a")}</b>.
                </div>
              )
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-sage-600" /> Instructions
            </CardTitle>
          </CardHeader>
          <CardBody>
            <InstructionPicker
              testType={testType}
              preset={preset}
              points={points}
              notes={notes}
              onPreset={setPreset}
              onPoints={setPoints}
              onNotes={setNotes}
              previewCtx={ctx}
              disabled={disabled}
            />
          </CardBody>
        </Card>
      </fieldset>

      {error && <Alert tone="error">{error}</Alert>}
      {!disabled && (
        <div className="sticky bottom-4 z-10 flex justify-end">
          <Button type="submit" size="lg" loading={pending} disabled={!!windowProblem || !title.trim()} className="shadow-pop">
            <Save className="h-4 w-4" />
            {isEdit ? "Save details" : "Create test & add questions"}
          </Button>
        </div>
      )}
    </form>
  );
}
