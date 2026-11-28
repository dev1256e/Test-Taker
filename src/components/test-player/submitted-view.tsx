"use client";

import { useEffect } from "react";
import { CheckCircle2, Clock } from "lucide-react";
import { LinkButton } from "@/components/ui";

/** Shown after the test is submitted (by the student or automatically). */
export function SubmittedView({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-cream px-4">
      <div className="w-full max-w-md animate-pop-in rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-pop">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
          {auto ? <Clock className="h-8 w-8 text-emerald-600" /> : <CheckCircle2 className="h-8 w-8 text-emerald-600" />}
        </div>
        <h1 className="mt-5 text-xl font-semibold text-stone-900">Your test has been submitted</h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          {auto ? "Time ran out, so your answers were submitted automatically." : "Well done! All your answers have been saved."} Your
          tutor will publish the results once grading is done.
        </p>
        <LinkButton href="/student" className="mt-6 w-full" size="lg">
          Back to my tests
        </LinkButton>
      </div>
    </div>
  );
}
