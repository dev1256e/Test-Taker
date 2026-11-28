"use client";

import { useState } from "react";
import { clearDsaMarks, saveDsaMarks } from "@/actions/grading";
import { Button, Input, Label, Textarea } from "@/components/ui";
import { useAction } from "@/components/use-action";

export function GradeForm({
  attemptId,
  questionId,
  maxMarks,
  initialMarks,
  initialFeedback,
}: {
  attemptId: string;
  questionId: string;
  maxMarks: number;
  initialMarks: number | null;
  initialFeedback: string;
}) {
  const { run, pending, error } = useAction();
  const [marks, setMarks] = useState(initialMarks == null ? "" : String(initialMarks));
  const [feedback, setFeedback] = useState(initialFeedback);
  const [saved, setSaved] = useState(false);

  return (
    <div className="space-y-3 rounded-lg border border-brand-200 bg-brand-50/50 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Label>Marks (out of {maxMarks})</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={0}
              max={maxMarks}
              step="0.5"
              className="w-28"
              value={marks}
              onChange={(e) => {
                setMarks(e.target.value);
                setSaved(false);
              }}
            />
            <div className="flex gap-1">
              {[0, maxMarks / 2, maxMarks].map((v) => (
                <button
                  key={v}
                  type="button"
                  className="rounded border border-stone-300 bg-white px-2 py-1 text-xs text-stone-600 hover:bg-stone-50"
                  onClick={() => {
                    setMarks(String(v));
                    setSaved(false);
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>
        {initialMarks == null ? (
          <span className="pb-2 text-xs font-medium text-amber-700">Needs grading</span>
        ) : (
          <span className="pb-2 text-xs font-medium text-emerald-700">Graded</span>
        )}
      </div>
      <div>
        <Label>Feedback for the student (optional)</Label>
        <Textarea
          rows={2}
          value={feedback}
          onChange={(e) => {
            setFeedback(e.target.value);
            setSaved(false);
          }}
          placeholder="e.g. Correct approach, but misses the empty-array edge case."
        />
      </div>
      <div className="flex items-center gap-3">
        <Button
          size="sm"
          disabled={pending || marks === ""}
          onClick={() => run(() => saveDsaMarks(attemptId, questionId, { marks, feedback }), { onSuccess: () => setSaved(true) })}
        >
          {pending ? "Saving…" : "Save marks"}
        </Button>
        {initialMarks != null && (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() =>
              run(() => clearDsaMarks(attemptId, questionId), {
                onSuccess: () => {
                  setMarks("");
                  setSaved(false);
                },
              })
            }
          >
            Clear grade
          </Button>
        )}
        {saved && !error && <span className="text-xs text-emerald-700">Saved</span>}
        {error && <span className="text-xs text-rose-600">{error}</span>}
      </div>
    </div>
  );
}
