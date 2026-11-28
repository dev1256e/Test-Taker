"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type R = { ok: boolean; error?: string } | void | undefined;

/** Runs a server action in a transition, surfaces its error, and refreshes the page on success. */
export function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<R>, opts?: { refresh?: boolean; onSuccess?: () => void }) {
    setError(null);
    start(async () => {
      try {
        const res = await fn();
        if (res && res.ok === false) {
          setError(res.error ?? "Something went wrong");
          return;
        }
        opts?.onSuccess?.();
        if (opts?.refresh !== false) router.refresh();
      } catch (e) {
        // redirect() from a server action: Next performs the navigation itself.
        if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) return;
        setError(e instanceof Error ? e.message : "Something went wrong");
      }
    });
  }

  return { run, pending, error, setError };
}
