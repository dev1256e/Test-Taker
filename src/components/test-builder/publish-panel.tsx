"use client";

import Link from "next/link";
import { CheckCircle2, Circle, Plus, Rocket, Trash2, Undo2 } from "lucide-react";
import { addSection, deleteTest, publishTest, unpublishTest } from "@/actions/tests";
import { Button } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/overlays";
import { useAction } from "@/components/use-action";
import { cn } from "@/lib/utils";

export function PublishPanel({
  testId,
  status,
  problems,
  editable,
  hasAttempts,
  assignedCount,
}: {
  testId: string;
  status: "DRAFT" | "PUBLISHED";
  problems: string[];
  editable: boolean;
  hasAttempts: boolean;
  assignedCount: number;
}) {
  const { run, pending } = useAction();
  const steps = [
    { done: problems.length === 0, label: problems.length === 0 ? "Questions ready" : `${problems.length} thing${problems.length === 1 ? "" : "s"} to fix` },
    { done: assignedCount > 0, label: assignedCount > 0 ? `${assignedCount} student${assignedCount === 1 ? "" : "s"} assigned` : "No students assigned yet", href: `/tutor/tests/${testId}/assign` },
    { done: status === "PUBLISHED", label: status === "PUBLISHED" ? "Published" : "Not published" },
  ];

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {steps.map((s) => (
          <li key={s.label} className="flex items-center gap-2.5 text-sm">
            {s.done ? <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" /> : <Circle className="h-4.5 w-4.5 text-stone-300" />}
            {s.href && !s.done ? (
              <Link href={s.href} className="font-medium text-brand-600 hover:underline">
                {s.label}
              </Link>
            ) : (
              <span className={cn(s.done ? "text-stone-700" : "text-stone-500")}>{s.label}</span>
            )}
          </li>
        ))}
      </ul>

      {status === "DRAFT" && problems.length > 0 && (
        <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
          <div className="mb-1 font-semibold">Before publishing:</div>
          <ul className="list-disc space-y-0.5 pl-4">
            {problems.slice(0, 6).map((p) => (
              <li key={p}>{p}</li>
            ))}
            {problems.length > 6 && <li>…and {problems.length - 6} more</li>}
          </ul>
        </div>
      )}
      {status === "PUBLISHED" && (
        <p className="text-xs text-stone-500">
          {editable ? "Students can see it. You can still edit until the window opens." : "The window has opened, so questions are locked."}
        </p>
      )}

      <div className="flex flex-col gap-2">
        {status === "DRAFT" ? (
          <Button
            className="w-full"
            loading={pending}
            disabled={problems.length > 0}
            onClick={() => run(() => publishTest(testId), { successMessage: "Test published. Assigned students can now see it." })}
          >
            <Rocket className="h-4 w-4" /> Publish test
          </Button>
        ) : (
          !hasAttempts && (
            <Button variant="outline" className="w-full" loading={pending} onClick={() => run(() => unpublishTest(testId), { successMessage: "Moved back to draft" })}>
              <Undo2 className="h-4 w-4" /> Move back to draft
            </Button>
          )
        )}
        <ConfirmButton
          title="Delete this test?"
          description={hasAttempts ? "Students have already taken it. Their attempts and results will be deleted too." : "This can't be undone."}
          confirmLabel="Delete test"
          tone="danger"
          onConfirm={() => new Promise<void>((resolve) => run(() => deleteTest(testId), { refresh: false, onSuccess: resolve, onError: resolve }))}
        >
          <Button variant="ghost" size="sm" className="w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700">
            <Trash2 className="h-4 w-4" /> Delete test
          </Button>
        </ConfirmButton>
      </div>
    </div>
  );
}

export function AddSectionButton({ testId, single }: { testId: string; single: boolean }) {
  const { run, pending } = useAction();
  return (
    <Button variant="outline" loading={pending} onClick={() => run(() => addSection(testId), { successMessage: single ? "Split into sections" : "Section added" })}>
      {!pending && <Plus className="h-4 w-4" />}
      {single ? "Split into sections" : "Add section"}
    </Button>
  );
}
