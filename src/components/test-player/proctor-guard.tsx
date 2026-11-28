"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui";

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
  const [warning, setWarning] = useState<string | null>(null);
  const last = useRef<Record<EventType, number>>({ TAB_HIDDEN: 0, FULLSCREEN_EXIT: 0, PASTE_BLOCKED: 0 });
  const away = useRef(false);

  const log = useCallback(
    (type: EventType, message: string) => {
      const now = Date.now();
      if (now - last.current[type] < 1500) return; // de-duplicate bursts
      last.current[type] = now;
      setWarning(message);
      onEvent(type);
    },
    [onEvent],
  );

  useEffect(() => {
    if (onPasteBlockedRef) onPasteBlockedRef.current = () => log("PASTE_BLOCKED", "Pasting is disabled during the test. This attempt was recorded.");
  }, [log, onPasteBlockedRef]);

  // Fullscreen tracking
  useEffect(() => {
    const enabled = typeof document !== "undefined" && !!document.fullscreenEnabled;
    setSupported(enabled);
    if (!enabled) return;
    setIsFs(!!document.fullscreenElement);
    const onChange = () => {
      const fs = !!document.fullscreenElement;
      setIsFs(fs);
      if (!fs) log("FULLSCREEN_EXIT", "You left fullscreen. This has been recorded.");
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [log]);

  // Tab / window switching
  useEffect(() => {
    const leave = () => {
      if (away.current) return;
      away.current = true;
      log("TAB_HIDDEN", "You switched away from the test. This has been recorded.");
    };
    const back = () => {
      if (document.visibilityState === "visible" && document.hasFocus()) away.current = false;
    };
    const onVis = () => (document.visibilityState === "hidden" ? leave() : back());
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", leave);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", leave);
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

  useEffect(() => {
    if (!warning) return;
    const t = setTimeout(() => setWarning(null), 5000);
    return () => clearTimeout(t);
  }, [warning]);

  const enterFs = () => {
    document.documentElement.requestFullscreen?.().catch(() => setSupported(false));
  };

  return (
    <div className="no-select">
      {warning && (
        <div className="fixed left-1/2 top-3 z-[60] flex -transtone-x-1/2 items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-white shadow-lg">
          <ShieldAlert className="h-4 w-4" />
          {warning}
        </div>
      )}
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
