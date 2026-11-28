"use client";

import { useCallback, useEffect, useRef } from "react";
import { heartbeat } from "@/actions/attempts";
import type { ProctorEventType } from "./proctor-guard";

const HEARTBEAT_MS = 15_000;

// One id per page load (survives section changes, which remount the player; a reload makes a new one).
let pageInstanceId: string | null = null;
function instanceId(): string {
  if (!pageInstanceId) {
    pageInstanceId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
  return pageInstanceId;
}

/**
 * Sends a heartbeat every 15 s (and right away when a proctoring event happens).
 * Returns `report(type)` for the proctoring guard. `onStatus` gets the server's view of the attempt
 * so the page can react if a section/test was ended elsewhere.
 */
export function useIntegrity(attemptId: string, onStatus: (status: string, index: number) => void) {
  const queue = useRef<ProctorEventType[]>([]);
  const sending = useRef(false);
  const statusRef = useRef(onStatus);
  statusRef.current = onStatus;

  const send = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    const events = queue.current.splice(0, 30);
    try {
      const res = await heartbeat(attemptId, { instanceId: instanceId(), events });
      if (res.ok) statusRef.current(res.status, res.index);
    } catch {
      queue.current.unshift(...events); // retry with the next beat
    } finally {
      sending.current = false;
      if (queue.current.length) setTimeout(() => void send(), 1000);
    }
  }, [attemptId]);

  useEffect(() => {
    void send();
    const id = setInterval(() => void send(), HEARTBEAT_MS);
    // Beat immediately when the page becomes visible again (timers are throttled while hidden/asleep).
    const onVisible = () => document.visibilityState === "visible" && void send();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [send]);

  return useCallback(
    (type: ProctorEventType) => {
      queue.current.push(type);
      void send();
    },
    [send],
  );
}
