"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppWindow, ClipboardX, Maximize, Minimize, ShieldAlert, X } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { canEnforceFullscreen, isTouchFirst } from "@/lib/device";

export type ProctorEventType = "TAB_HIDDEN" | "FULLSCREEN_EXIT" | "PASTE_BLOCKED";
type EventType = ProctorEventType;

/**
 * Browser-side proctoring for an active attempt:
 *  - asks for fullscreen and hides the test until the student is in fullscreen
 *  - reports leaving the tab/window, leaving fullscreen, and blocked pastes (via onEvent → heartbeat)
 *  - blocks paste/copy/cut/drop/context menu on the whole page
 * The server adds its own checks that can't be switched off here (see actions/attempts.ts heartbeat).
 */
export function ProctorGuard({
  onEvent,
  children,
  onPasteBlockedRef,
}: {
  onEvent: (type: ProctorEventType) => void;
  children: React.ReactNode;
  /** Receives a function the code editor can call when it blocks a paste. */
  onPasteBlockedRef?: React.MutableRefObject<(() => void) | null>;
}) {
  const [isFs, setIsFs] = useState(true);
  const [supported, setSupported] = useState(true);
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const last = useRef<Record<EventType, number>>({ TAB_HIDDEN: 0, FULLSCREEN_EXIT: 0, PASTE_BLOCKED: 0 });
  const away = useRef(false);

  const log = useCallback(
    (type: EventType, _message?: string) => {
      const now = Date.now();
      if (now - last.current[type] < 1500) return; // de-duplicate bursts
      last.current[type] = now;
      warningCounts[type] += 1;
      const total = warningCounts.TAB_HIDDEN + warningCounts.FULLSCREEN_EXIT + warningCounts.PASTE_BLOCKED;
      setWarnings((ws) => [...ws.filter((w) => w.type !== type).slice(-2), { id: now, type, total }]);
      onEvent(type);
    },
    [onEvent],
  );
  const dismiss = useCallback((id: number) => setWarnings((ws) => ws.filter((w) => w.id !== id)), []);

  useEffect(() => {
    if (onPasteBlockedRef) onPasteBlockedRef.current = () => log("PASTE_BLOCKED", "Pasting is disabled during the test. This attempt was recorded.");
  }, [log, onPasteBlockedRef]);

  // Fullscreen tracking (not on iPad/iPhone: Safari leaves fullscreen whenever the keyboard opens)
  const fsChangedAt = useRef(0);
  useEffect(() => {
    const onAnyChange = () => (fsChangedAt.current = Date.now());
    document.addEventListener("fullscreenchange", onAnyChange);
    const enabled = canEnforceFullscreen();
    setSupported(enabled);
    if (!enabled) return () => document.removeEventListener("fullscreenchange", onAnyChange);
    setIsFs(!!document.fullscreenElement);
    const onChange = () => {
      const fs = !!document.fullscreenElement;
      setIsFs(fs);
      if (!fs) log("FULLSCREEN_EXIT", "You left fullscreen. This has been recorded.");
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onAnyChange);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, [log]);

  // Tab / window switching
  useEffect(() => {
    // On touch devices the keyboard, shortcut bar or dictation can blur the page for a moment,
    // so a blur only counts if focus doesn't come back within a second. Hiding the page
    // (switching app or tab) always counts straight away.
    const blurGraceMs = isTouchFirst() ? 1000 : 0;
    let blurTimer: ReturnType<typeof setTimeout> | null = null;
    const clearBlur = () => {
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = null;
    };
    const leave = () => {
      clearBlur();
      if (away.current) return;
      away.current = true;
      log("TAB_HIDDEN", "You switched away from the test. This has been recorded.");
    };
    const onBlur = () => {
      // Entering/leaving fullscreen briefly blurs the window in some browsers.
      if (Date.now() - fsChangedAt.current < 1500) return;
      if (!blurGraceMs) return leave();
      clearBlur();
      blurTimer = setTimeout(() => {
        blurTimer = null;
        if (!document.hasFocus()) leave();
      }, blurGraceMs);
    };
    const back = () => {
      clearBlur();
      if (document.visibilityState === "visible" && document.hasFocus()) away.current = false;
    };
    const onVis = () => (document.visibilityState === "hidden" ? leave() : back());
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", back);
    return () => {
      clearBlur();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", back);
    };
  }, [log]);

  // Clipboard / drag / context-menu blocking (capture phase, before any editor sees it)
  useEffect(() => {
    const onPaste = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      log("PASTE_BLOCKED", "Pasting is disabled during the test. This attempt was recorded.");
    };
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    // Some mobile keyboards / clipboard managers insert text without a "paste" event.
    const onBeforeInput = (e: Event) => {
      const t = (e as InputEvent).inputType;
      if (t === "insertFromPaste" || t === "insertFromDrop" || t === "insertFromPasteAsQuotation") onPaste(e);
    };
    window.addEventListener("beforeinput", onBeforeInput, true);
    window.addEventListener("paste", onPaste, true);
    window.addEventListener("copy", block, true);
    window.addEventListener("cut", block, true);
    window.addEventListener("drop", block, true);
    window.addEventListener("dragstart", block, true);
    window.addEventListener("contextmenu", block, true);
    return () => {
      window.removeEventListener("beforeinput", onBeforeInput, true);
      window.removeEventListener("paste", onPaste, true);
      window.removeEventListener("copy", block, true);
      window.removeEventListener("cut", block, true);
      window.removeEventListener("drop", block, true);
      window.removeEventListener("dragstart", block, true);
      window.removeEventListener("contextmenu", block, true);
    };
  }, [log]);

  const enterFs = () => {
    document.documentElement.requestFullscreen?.().catch(() => setSupported(false));
  };

  return (
    <div className="no-select">
      {/* Big, unmissable warnings in the top-right corner */}
      <div className="pointer-events-none fixed right-3 top-3 z-[95] flex w-[min(400px,calc(100vw-1.5rem))] flex-col gap-3 sm:right-5 sm:top-5" aria-live="assertive">
        {warnings.map((w) => (
          <WarningCard key={w.id} warning={w} onDone={() => dismiss(w.id)} />
        ))}
      </div>
      {supported && !isFs && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center bg-stone-900/95 p-6 text-center text-white">
          <div className="max-w-md">
            <Maximize className="mx-auto mb-4 h-10 w-10 text-brand-300" />
            <h2 className="text-xl font-semibold">Fullscreen required</h2>
            <p className="mt-2 text-sm text-stone-300">
              This test must be taken in fullscreen. Your timer keeps running. Return to fullscreen to continue.
            </p>
            <Button size="lg" className="mt-6" onClick={enterFs}>
              Enter fullscreen
            </Button>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}

// ---------- warning cards ----------

type Warning = { id: number; type: EventType; total: number };

/** Kept for the whole page so counts continue across sections. */
const warningCounts: Record<EventType, number> = { TAB_HIDDEN: 0, FULLSCREEN_EXIT: 0, PASTE_BLOCKED: 0 };

const WARNING_COPY: Record<EventType, { title: string; body: string; tone: "red" | "amber"; Icon: typeof ShieldAlert }> = {
  TAB_HIDDEN: { title: "Tab switch detected", body: "You left the test window. Stay on this page until you submit.", tone: "red", Icon: AppWindow },
  FULLSCREEN_EXIT: { title: "Fullscreen exited", body: "Return to fullscreen to continue your test.", tone: "red", Icon: Minimize },
  PASTE_BLOCKED: { title: "Paste blocked", body: "Copy and paste are disabled during the test.", tone: "amber", Icon: ClipboardX },
};

const SHOW_MS = 6500;

function WarningCard({ warning, onDone }: { warning: Warning; onDone: () => void }) {
  const copy = WARNING_COPY[warning.type];
  const [visible, setVisible] = useState(() => typeof document === "undefined" || document.visibilityState === "visible");

  // Start the countdown only once the student can actually see it (e.g. after returning to the tab).
  useEffect(() => {
    if (visible) return;
    const on = () => document.visibilityState === "visible" && setVisible(true);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(t);
  }, [visible, onDone]);

  const red = copy.tone === "red";
  return (
    <div
      role="alert"
      className={cn(
        "pointer-events-auto overflow-hidden rounded-2xl border-2 bg-white shadow-2xl animate-slide-in",
        red ? "border-rose-500" : "border-amber-400",
      )}
    >
      <div className="flex gap-4 p-4">
        <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl", red ? "bg-rose-100 text-rose-600" : "bg-amber-100 text-amber-600")}>
          <copy.Icon className="h-7 w-7" />
        </div>
        <div className="min-w-0 flex-1">
          <div className={cn("text-lg font-bold leading-tight", red ? "text-rose-700" : "text-amber-800")}>{copy.title}</div>
          <p className="mt-1 text-[15px] leading-snug text-stone-700">{copy.body}</p>
          <div className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-stone-900">
            <ShieldAlert className="h-4 w-4" /> Warning #{warning.total} · your tutor can see this
          </div>
        </div>
        <button onClick={onDone} className="self-start rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700" aria-label="Dismiss">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="h-1 bg-stone-100">
        <div
          className={cn("h-full origin-left", red ? "bg-rose-500" : "bg-amber-400")}
          style={visible ? { animation: `shrink ${SHOW_MS}ms linear forwards` } : undefined}
        />
      </div>
    </div>
  );
}
