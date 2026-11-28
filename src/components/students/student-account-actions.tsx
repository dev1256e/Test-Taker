"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound } from "lucide-react";
import { cancelResetCode, createResetCode, unlockStudent } from "@/actions/reset-codes";
import { Button } from "@/components/ui";
import { Modal } from "@/components/test-player/modal";

export function StudentAccountActions({
  studentId,
  studentName,
  locked,
  hasActiveCode,
}: {
  studentId: string;
  studentName: string;
  locked: boolean;
  hasActiveCode: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [issued, setIssued] = useState<{ code: string; expiresAt: string; email: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function issue() {
    setError(null);
    start(async () => {
      const res = await createResetCode(studentId);
      if (!res.ok) return setError(res.error);
      setCopied(false);
      setIssued({ code: res.code, expiresAt: res.expiresAt, email: res.email });
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {locked && (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() =>
            start(async () => {
              await unlockStudent(studentId);
              router.refresh();
            })
          }
        >
          Unlock
        </Button>
      )}
      {hasActiveCode && (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() =>
            start(async () => {
              await cancelResetCode(studentId);
              router.refresh();
            })
          }
        >
          Cancel code
        </Button>
      )}
      <Button size="sm" variant="outline" disabled={pending} onClick={issue}>
        <KeyRound className="h-4 w-4" /> {hasActiveCode ? "New reset code" : "Reset code"}
      </Button>
      {error && <span className="text-xs text-rose-600">{error}</span>}

      <Modal
        open={issued !== null}
        title={`Reset code for ${studentName}`}
        confirmLabel="Done"
        onConfirm={() => setIssued(null)}
      >
        {issued && (
          <div className="space-y-4 text-left">
            <p>Give this code to the student. It works once and is shown only now.</p>
            <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-dashed border-sand-400 bg-sand-50 px-4 py-3">
              <span className="font-mono text-2xl font-semibold tracking-[0.2em] text-brand-700">{issued.code}</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  await navigator.clipboard?.writeText(issued.code).catch(() => {});
                  setCopied(true);
                }}
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-stone-600">
              <li>
                The student opens <b>Forgot your password?</b> on the sign-in page.
              </li>
              <li>
                They enter their email (<span className="font-mono">{issued.email}</span>), this code, and a new password.
              </li>
            </ol>
            <p className="text-xs text-stone-500">
              Expires at {new Date(issued.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}. Creating a
              new code cancels this one.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
