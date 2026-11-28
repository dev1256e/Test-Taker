"use client";

import { useEffect } from "react";
import { Button, LinkButton } from "@/components/ui";
import { Logo } from "@/components/logo";

/** Shown instead of a blank 500 when a page fails (e.g. a brief network/database hiccup). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <Logo size={64} className="mx-auto rounded-2xl" />
        <h1 className="mt-6 text-xl font-semibold text-brand-600">Something went wrong</h1>
        <p className="mt-2 text-sm text-stone-600">
          This is usually a brief connection problem. Your saved answers are safe. Please try again.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={reset}>Try again</Button>
          <LinkButton href="/" variant="outline">
            Go home
          </LinkButton>
        </div>
        {error.digest && <p className="mt-6 text-xs text-stone-400">Reference: {error.digest}</p>}
      </div>
    </main>
  );
}
