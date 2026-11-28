import { Check, X } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { Badge } from "@/components/ui";
import type { DsaExample, McqOption } from "@/db/schema";
import { cn, formatMarks } from "@/lib/utils";

export function MarksBadge({ marks, negativeMarks }: { marks: number; negativeMarks?: number }) {
  return (
    <span className="flex items-center gap-1.5">
      <Badge color="green">+{formatMarks(marks)}</Badge>
      {!!negativeMarks && <Badge color="red">−{formatMarks(negativeMarks)}</Badge>}
    </span>
  );
}

/**
 * MCQ options. Interactive when onToggle is set. In review mode it shows correct and
 * wrong choices (pass `correctIds`).
 */
export function McqOptions({
  name,
  options,
  multiSelect,
  selected,
  onToggle,
  correctIds,
}: {
  name: string;
  options: McqOption[];
  multiSelect: boolean;
  selected: string[];
  onToggle?: (id: string) => void;
  correctIds?: string[];
}) {
  const review = correctIds !== undefined;
  return (
    <div className="space-y-2">
      <div className="text-xs text-stone-500">{multiSelect ? "Select all that apply" : "Select one"}</div>
      {options.map((o, i) => {
        const isSel = selected.includes(o.id);
        const isCorrect = review && correctIds!.includes(o.id);
        return (
          <label
            key={o.id}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-sm transition-colors",
              !review && (isSel ? "border-brand-500 bg-brand-50" : "border-stone-200 bg-white hover:bg-stone-50"),
              review && isCorrect && "border-emerald-400 bg-emerald-50",
              review && !isCorrect && isSel && "border-rose-400 bg-rose-50",
              review && !isCorrect && !isSel && "border-stone-200 bg-white",
              !onToggle && "cursor-default",
            )}
          >
            <input
              type={multiSelect ? "checkbox" : "radio"}
              name={name}
              checked={isSel}
              disabled={!onToggle}
              readOnly={!onToggle}
              // Only attach a handler when interactive: this component is also server-rendered (review/preview).
              onChange={onToggle ? () => onToggle(o.id) : undefined}
              className="mt-0.5 h-4 w-4 accent-brand-600"
            />
            <span className="w-5 shrink-0 font-medium text-stone-500">{String.fromCharCode(65 + i)}.</span>
            <div className="flex-1">
              <Markdown className="prose-sm prose-p:my-0">{o.text}</Markdown>
            </div>
            {review && isCorrect && <Check className="h-4 w-4 shrink-0 text-emerald-600" />}
            {review && !isCorrect && isSel && <X className="h-4 w-4 shrink-0 text-rose-600" />}
          </label>
        );
      })}
    </div>
  );
}

/** LeetCode-style problem statement (left pane). */
export function ProblemStatement({
  index,
  title,
  prompt,
  examples,
  constraints,
  marks,
}: {
  index?: number;
  title: string;
  prompt: string;
  examples: DsaExample[];
  constraints: string;
  marks: number;
}) {
  const shown = examples.filter((e) => e.input.trim() || e.output.trim());
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-semibold text-stone-900">
          {index !== undefined && `${index + 1}. `}
          {title || "Untitled problem"}
        </h2>
        <MarksBadge marks={marks} />
      </div>
      <Markdown className="prose-sm">{prompt}</Markdown>
      {shown.map((ex, i) => (
        <div key={i}>
          <div className="mb-1.5 text-sm font-semibold text-stone-800">Example {i + 1}:</div>
          <div className="rounded-lg border-l-4 border-stone-300 bg-stone-50 px-4 py-3 font-mono text-[13px] leading-relaxed text-stone-800">
            <div className="whitespace-pre-wrap">
              <span className="font-semibold text-stone-900">Input:</span> {ex.input}
            </div>
            <div className="whitespace-pre-wrap">
              <span className="font-semibold text-stone-900">Output:</span> {ex.output}
            </div>
            {ex.explanation && (
              <div className="whitespace-pre-wrap font-sans">
                <span className="font-semibold text-stone-900">Explanation:</span> {ex.explanation}
              </div>
            )}
          </div>
        </div>
      ))}
      {constraints.trim() && (
        <div>
          <div className="mb-1.5 text-sm font-semibold text-stone-800">Constraints:</div>
          <Markdown className="prose-sm">{constraints}</Markdown>
        </div>
      )}
    </div>
  );
}
