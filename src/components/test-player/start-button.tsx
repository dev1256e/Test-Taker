"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startAttempt } from "@/actions/attempts";
import { Alert, Button } from "@/components/ui";

export function StartButton({ testId }: { testId: string }) {
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setError(null);
    setPending(true);
    // Fullscreen needs a user gesture, so request it right here in the click handler.
    try {
      if (document.fullscreenEnabled && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      /* the test page will ask again */
    }
    const res = await startAttempt(testId).catch(() => ({ ok: false as const, error: "Network error. Please try again." }));
    if (!res.ok) {
      setError(res.error);
      setPending(false);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      return;
    }
    router.push(`/student/attempts/${res.attemptId}`);
  }

  return (
    <div className="space-y-4">
      <label className="flex items-start gap-2 text-sm text-stone-700">
        <input type="checkbox" className="mt-0.5 h-4 w-4" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        I have read the instructions. I understand the timer starts as soon as I begin, and leaving fullscreen or the tab is recorded.
      </label>
      {error && <Alert tone="error">{error}</Alert>}
      <Button size="lg" disabled={!agreed || pending} onClick={start}>
        {pending ? "Starting…" : "Start test"}
      </Button>
    </div>
  );
}
