"use client";

import { Button } from "@/components/ui";

/**
 * In-page modal used during the test. Native confirm() is avoided because it blurs the
 * window (which would count as a tab switch).
 */
export function Modal({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  pending,
  tone = "primary",
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel?: () => void;
  pending?: boolean;
  tone?: "primary" | "danger";
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex animate-fade-in items-center justify-center bg-stone-900/45 p-4 text-left backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <div className="w-full max-w-md animate-pop-in rounded-2xl border border-stone-200 bg-white p-6 text-left font-normal shadow-pop">
        <h3 className="text-lg font-semibold text-stone-900">{title}</h3>
        <div className="mt-2 text-sm leading-relaxed text-stone-600">{children}</div>
        <div className="mt-6 flex justify-end gap-2">
          {onCancel && (
            <Button variant="outline" onClick={onCancel} disabled={pending}>
              {cancelLabel}
            </Button>
          )}
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={pending}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
