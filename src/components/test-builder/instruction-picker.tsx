"use client";

import { useMemo, useState } from "react";
import { Eye, ListChecks } from "lucide-react";
import { Select } from "@/components/ui/overlays";
import { Field, Textarea } from "@/components/ui";
import { Markdown } from "@/components/markdown";
import {
  GROUP_LABELS,
  INSTRUCTION_POINTS,
  PRESETS,
  pointAppliesToType,
  presetPoints,
  resolveInstructions,
  type InstructionContext,
  type InstructionGroup,
} from "@/lib/instructions";
import type { TestType } from "@/lib/test-shape";
import { cn } from "@/lib/utils";

export function InstructionPicker({
  testType,
  preset,
  points,
  notes,
  onPreset,
  onPoints,
  onNotes,
  previewCtx,
  disabled,
}: {
  testType: TestType;
  preset: string;
  points: string[];
  notes: string;
  onPreset: (preset: string) => void;
  onPoints: (points: string[]) => void;
  onNotes: (notes: string) => void;
  previewCtx: InstructionContext;
  disabled?: boolean;
}) {
  const [view, setView] = useState<"choose" | "preview">("choose");
  const chosen = useMemo(() => new Set(points), [points]);
  const resolved = useMemo(() => resolveInstructions(points, previewCtx), [points, previewCtx]);
  const isCustom = [...(PRESETS.find((p) => p.id === preset)?.points ?? [])].sort(byOrder).join() !== [...points].sort(byOrder).join();

  function toggle(id: string) {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onPoints(INSTRUCTION_POINTS.map((p) => p.id).filter((x) => next.has(x)));
  }

  const groups = Object.keys(GROUP_LABELS) as InstructionGroup[];
  let n = 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Start from a preset" className="min-w-[240px] flex-1" htmlFor="preset">
          <Select
            id="preset"
            value={preset}
            disabled={disabled}
            onValueChange={(v) => {
              onPreset(v);
              onPoints(presetPoints(v));
            }}
            options={PRESETS.map((p) => ({ value: p.id, label: p.label, description: p.description }))}
          />
        </Field>
        <div className="flex rounded-lg bg-stone-100 p-1 text-sm">
          {(
            [
              ["choose", "Choose points", ListChecks],
              ["preview", "Student preview", Eye],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors",
                view === id ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800",
              )}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </div>
      {isCustom && <p className="-mt-2 text-xs text-sand-700">Customised from the preset.</p>}

      {view === "choose" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((g) => {
            const items = INSTRUCTION_POINTS.filter((p) => p.group === g);
            return (
              <fieldset key={g} disabled={disabled} className="rounded-xl border border-stone-200 p-4">
                <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">{GROUP_LABELS[g]}</legend>
                <div className="mt-1 space-y-1.5">
                  {items.map((p) => {
                    const relevant = pointAppliesToType(p.id, testType);
                    return (
                      <label
                        key={p.id}
                        className={cn(
                          "flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-stone-50",
                          !relevant && "cursor-not-allowed opacity-45",
                        )}
                        title={relevant ? undefined : "Not relevant for this test type"}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 rounded accent-brand-600"
                          checked={chosen.has(p.id) && relevant}
                          disabled={!relevant}
                          onChange={() => toggle(p.id)}
                        />
                        <span className="text-stone-700">{p.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-stone-200 bg-surface p-5">
          {resolved.length === 0 ? (
            <p className="text-sm text-stone-500">No standard instructions selected.</p>
          ) : (
            <div className="space-y-4">
              {resolved.map((g) => (
                <div key={g.group}>
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-sage-700">{g.label}</div>
                  <ol className="space-y-1.5">
                    {g.items.map((t) => (
                      <li key={t} className="flex gap-3 text-sm text-stone-700">
                        <span className="w-5 shrink-0 text-right tabular-nums text-stone-400">{++n}.</span>
                        <Markdown className="prose-sm prose-p:my-0 prose-strong:text-stone-900">{t}</Markdown>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          )}
          <p className="mt-4 border-t border-stone-200 pt-3 text-xs text-stone-500">
            Points about sections, marking and coding fill in automatically from the questions you add.
          </p>
        </div>
      )}

      <Field label="Additional notes from you (optional)" htmlFor="notes" hint="Shown after the standard instructions. Markdown supported.">
        <Textarea
          id="notes"
          rows={3}
          disabled={disabled}
          value={notes}
          onChange={(e) => onNotes(e.target.value)}
          placeholder="e.g. Keep a pen and paper ready for rough work."
        />
      </Field>
    </div>
  );
}

const ORDER = new Map(INSTRUCTION_POINTS.map((p, i) => [p.id, i]));
function byOrder(a: string, b: string) {
  return (ORDER.get(a) ?? 0) - (ORDER.get(b) ?? 0);
}
