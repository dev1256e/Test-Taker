"use client";

import { cn, formatDuration } from "@/lib/utils";

const PRESETS = [15, 30, 45, 60, 90, 120, 180];

/** Duration in minutes: one-tap presets plus custom hours/minutes. */
export function DurationPicker({
  value,
  onChange,
  disabled,
  presets = PRESETS,
}: {
  value: number;
  onChange: (minutes: number) => void;
  disabled?: boolean;
  presets?: number[];
}) {
  const h = Math.floor(value / 60);
  const m = value % 60;
  const set = (hh: number, mm: number) => onChange(Math.max(1, Math.min(24 * 60, hh * 60 + mm)));
  const num = "h-10 w-16 rounded-lg border border-stone-200 bg-white px-2 text-center text-sm tabular-nums shadow-xs focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:bg-stone-50";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            disabled={disabled}
            onClick={() => onChange(p)}
            className={cn(
              "h-8 rounded-full px-3 text-xs font-medium ring-1 ring-inset transition-colors disabled:opacity-50",
              value === p ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-stone-700 ring-stone-200 hover:ring-stone-300",
            )}
          >
            {formatDuration(p)}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 text-sm text-stone-600">
        <input
          type="number"
          min={0}
          max={24}
          disabled={disabled}
          className={num}
          value={h}
          onChange={(e) => set(Number(e.target.value || 0), m)}
          aria-label="Hours"
        />
        <span>h</span>
        <input
          type="number"
          min={0}
          max={59}
          step={5}
          disabled={disabled}
          className={num}
          value={m}
          onChange={(e) => set(h, Math.min(59, Number(e.target.value || 0)))}
          aria-label="Minutes"
        />
        <span>min</span>
      </div>
    </div>
  );
}
