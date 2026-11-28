"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, PlayCircle } from "lucide-react";
import { LinkButton } from "@/components/ui";
import { formatRemaining } from "@/components/local-time";
import { cn } from "@/lib/utils";

type Phase = "upcoming" | "live" | "closed";

/**
 * Live view of a test's start window using the *server's* clock (so a fast or slow
 * device clock doesn't matter). When the countdown hits zero it switches to the
 * "live" UI immediately on the client and refreshes server data in the background.
 */
export function useWindowPhase(windowStart: string, windowEnd: string, serverNow: string) {
  const router = useRouter();
  const start = Date.parse(windowStart);
  const end = Date.parse(windowEnd);
  const [offset] = useState(() => Date.parse(serverNow) - Date.now());
  const [now, setNow] = useState(() => Date.parse(serverNow));
  const lastPhase = useRef<Phase | null>(null);

  useEffect(() => {
    // The server-time estimate runs slightly late (page-load delay), the device clock may be off either
    // way: use whichever is later so the button appears right at 00. The server accepts starts a few
    // seconds early, and StartButton retries briefly if needed.
    const tick = () => setNow(Math.max(Date.now(), Date.now() + offset));
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [offset]);

  const phase: Phase = now < start ? "upcoming" : now < end ? "live" : "closed";

  useEffect(() => {
    if (lastPhase.current && lastPhase.current !== phase) router.refresh(); // sync server-rendered bits quietly
    lastPhase.current = phase;
  }, [phase, router]);

  return { phase, msToStart: start - now, msToEnd: end - now };
}

/** Compact version for dashboard cards: countdown that turns into a Start button at 00. */
export function StartGateCard({
  testId,
  windowStart,
  windowEnd,
  serverNow,
}: {
  testId: string;
  windowStart: string;
  windowEnd: string;
  serverNow: string;
}) {
  const { phase, msToStart } = useWindowPhase(windowStart, windowEnd, serverNow);
  if (phase === "live") {
    return (
      <LinkButton href={`/student/tests/${testId}`} className="animate-pop-in">
        <PlayCircle className="h-4 w-4" /> Start test
      </LinkButton>
    );
  }
  if (phase === "closed") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-stone-500">
        <Lock className="h-4 w-4" /> Closed
      </span>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <div className="text-right">
        <div className="text-[11px] uppercase tracking-wide text-stone-500">Starts in</div>
        <div className={cn("font-mono text-lg font-semibold tabular-nums", msToStart < 60_000 ? "text-brand-600" : "text-stone-900")}>
          {formatRemaining(msToStart)}
        </div>
      </div>
      <LinkButton href={`/student/tests/${testId}`} variant="outline">
        Details
      </LinkButton>
    </div>
  );
}

/** Big countdown block for the instructions page. Renders `children` (the Start UI) once open. */
export function StartGate({
  windowStart,
  windowEnd,
  serverNow,
  children,
}: {
  windowStart: string;
  windowEnd: string;
  serverNow: string;
  children: React.ReactNode;
}) {
  const { phase, msToStart } = useWindowPhase(windowStart, windowEnd, serverNow);
  if (phase === "live") return <div className="animate-pop-in">{children}</div>;
  if (phase === "closed") {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-stone-100 px-4 py-3 text-sm text-stone-600">
        <Lock className="h-4 w-4" /> The window for this test has closed.
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2 py-2 text-center">
      <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">Test starts in</div>
      <div className={cn("font-mono text-4xl font-semibold tabular-nums sm:text-5xl", msToStart < 60_000 ? "text-brand-600" : "text-stone-900")}>
        {formatRemaining(msToStart)}
      </div>
      <p className="text-sm text-stone-500">Stay on this page. The Start button appears automatically.</p>
    </div>
  );
}
