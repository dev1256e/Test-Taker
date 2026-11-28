"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type R = { ok: boolean; error?: string } | void | undefined;

/**
 * Runs a server action in a transition with instant pending state, shows errors (and optional
 * success messages) as toasts, and refreshes the page on success.
 */
export function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(
    fn: () => Promise<R>,
    opts?: { refresh?: boolean; onSuccess?: () => void; onError?: () => void; successMessage?: string; silentError?: boolean },
  ) {
    if (pending) return; // ignore double clicks while running
    setError(null);
    start(async () => {
      try {
        const res = await fn();
        if (res && res.ok === false) {
          const msg = res.error ?? "Something went wrong";
          setError(msg);
          if (!opts?.silentError) toast.error(msg);
          opts?.onError?.();
          return;
        }
        if (opts?.successMessage) toast.success(opts.successMessage);
        opts?.onSuccess?.();
        if (opts?.refresh !== false) router.refresh();
      } catch (e) {
        // redirect() from a server action: Next performs the navigation itself.
        if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) return;
        const msg = e instanceof Error ? e.message : "Something went wrong";
        setError(msg);
        if (!opts?.silentError) toast.error("Couldn't complete that. Please check your connection and try again.");
        opts?.onError?.();
      }
    });
  }

  return { run, pending, error, setError };
}
