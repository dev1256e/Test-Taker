"use client";

import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { PlayerState } from "@/lib/player-state";
import { TestPlayer } from "./test-player";
import { SubmittedView } from "./submitted-view";

/**
 * Holds the live test state on the client. When a section ends, the server returns the next
 * section's state and we swap it in place (no page reload), with a brief "next section" banner.
 */
export function TestRunner({ initial }: { initial: PlayerState }) {
  const [state, setState] = useState(initial);
  const [banner, setBanner] = useState<string | null>(null);

  function onState(next: PlayerState) {
    if (next.status === "IN_PROGRESS" && next.current && next.currentSectionIndex !== state.currentSectionIndex) {
      setBanner(`Section ${next.currentSectionIndex + 1}: ${next.current.title}`);
    }
    setState(next);
  }

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 3500);
    return () => clearTimeout(t);
  }, [banner]);

  if (state.status !== "IN_PROGRESS" || !state.current) {
    return <SubmittedView auto={state.status === "AUTO_SUBMITTED"} />;
  }

  return (
    <>
      <TestPlayer key={state.current.sectionId} state={state} onState={onState} />
      {banner && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-[85] flex justify-center px-4">
          <div className="flex animate-pop-in items-center gap-3 rounded-2xl bg-brand-600 px-5 py-3 text-white shadow-pop">
            <CheckCircle2 className="h-5 w-5 text-sand-300" />
            <span className="text-sm">
              Previous section submitted <ArrowRight className="mx-1 inline h-4 w-4" /> <b>{banner}</b> has started
            </span>
          </div>
        </div>
      )}
    </>
  );
}
