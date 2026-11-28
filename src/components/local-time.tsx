"use client";

import { useEffect, useState } from "react";

const fmt = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

/** Renders a timestamp in the viewer's own timezone (avoids server-UTC rendering). */
export function LocalTime({ value, className }: { value: string | Date; className?: string }) {
  const [text, setText] = useState<string>("");
  useEffect(() => {
    setText(fmt.format(new Date(value)));
  }, [value]);
  return (
    <time className={className} dateTime={new Date(value).toISOString()}>
      {text || "…"}
    </time>
  );
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function formatRemaining(ms: number): string {
  if (ms <= 0) return "00:00";
  // Round up so "00:00" appears exactly when time is up (not up to a second early).
  const total = Math.ceil(ms / 1000);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}`;
}

/** Countdown to a moment; when it reaches zero, optional onDone fires once. */
export function Countdown({
  to,
  serverOffsetMs = 0,
  onDone,
  className,
}: {
  to: string | Date;
  serverOffsetMs?: number;
  onDone?: () => void;
  className?: string;
}) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState<number | null>(null);
  const [fired, setFired] = useState(false);

  useEffect(() => {
    const tick = () => setNow(Date.now() + serverOffsetMs);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [serverOffsetMs]);

  useEffect(() => {
    if (now != null && now >= target && !fired) {
      setFired(true);
      onDone?.();
    }
  }, [now, target, fired, onDone]);

  return <span className={className}>{now == null ? "…" : formatRemaining(target - now)}</span>;
}
