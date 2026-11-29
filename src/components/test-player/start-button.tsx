"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppWindow, Maximize, PlayCircle } from "lucide-react";
import { canEnforceFullscreen, isTouchFirst, useClientValue } from "@/lib/device";
import { loader } from "@monaco-editor/react";
import { useEffect } from "react";
import { startAttempt } from "@/actions/attempts";
import { Alert, Button } from "@/components/ui";
import { startNavProgress } from "@/components/nav-progress";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function StartButton({ testId, preloadEditor = false }: { testId: string; preloadEditor?: boolean }) {
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fullscreen = useClientValue(canEnforceFullscreen, true);

  // Warm up the code editor while the student reads the instructions (Monaco is laptop-only).
  useEffect(() => {
    if (preloadEditor && !isTouchFirst()) void loader.init().catch(() => {});
  }, [preloadEditor]);

  async function start() {
    setError(null);
    setPending(true);
    // Fullscreen needs a user gesture, so request it right here in the click handler.
    try {
      if (canEnforceFullscreen() && !document.fullscreenElement) await document.documentElement.requestFullscreen();
    } catch {
      /* the test page will ask again */
    }
    // A device clock can be a second or two off the server: retry briefly if "not open yet".
    let res: Awaited<ReturnType<typeof startAttempt>> | null = null;
    for (let i = 0; i < 4; i++) {
      res = await startAttempt(testId).catch(() => ({ ok: false as const, error: "Network error. Please try again." }));
      if (res.ok || !/hasn't opened/i.test(res.error)) break;
      await wait(1000);
    }
    if (!res || !res.ok) {
      setError(res?.error ?? "Couldn't start the test.");
      setPending(false);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      return;
    }
    startNavProgress();
    router.push(`/student/attempts/${res.attemptId}`);
  }

  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-700 transition-colors hover:border-brand-300">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          I have read and understood the instructions. I know the timer starts when I click <b>Start test</b>, and that
          {fullscreen ? " leaving fullscreen or switching tabs" : " switching apps or tabs"} is recorded.
        </span>
      </label>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" disabled={!agreed} loading={pending} onClick={start} className="min-w-44">
          {!pending && <PlayCircle className="h-5 w-5" />}
          {pending ? "Starting…" : "Start test"}
        </Button>
        <span className="flex items-center gap-1.5 text-xs text-stone-500">
          {fullscreen ? (
            <>
              <Maximize className="h-3.5 w-3.5" /> Opens in fullscreen
            </>
          ) : (
            <>
              <AppWindow className="h-3.5 w-3.5" /> Stay on this page. Switching apps or tabs is recorded.
            </>
          )}
        </span>
      </div>
    </div>
  );
}
