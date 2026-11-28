"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Countdown } from "./local-time";

/** Countdown that refreshes the page when it reaches zero (e.g. a window opening). */
export function CountdownRefresh({ to, className }: { to: string | Date; className?: string }) {
  const router = useRouter();
  return <Countdown to={to} className={className} onDone={() => setTimeout(() => router.refresh(), 1000)} />;
}

/** Re-fetches server data on an interval (tutor live monitor). */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
