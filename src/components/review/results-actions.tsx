"use client";

import { EyeOff, Send } from "lucide-react";
import { setResultsPublished } from "@/actions/tests";
import { Button } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/overlays";
import { useAction } from "@/components/use-action";

export function ResultsPublishToggle({
  testId,
  published,
  pendingGrading,
}: {
  testId: string;
  published: boolean;
  pendingGrading: number;
}) {
  const { run, pending } = useAction();
  const publish = () =>
    new Promise<void>((resolve) =>
      run(() => setResultsPublished(testId, true), { successMessage: "Results published to students", onSuccess: resolve, onError: resolve }),
    );

  if (published) {
    return (
      <Button variant="outline" loading={pending} onClick={() => run(() => setResultsPublished(testId, false), { successMessage: "Results hidden from students" })}>
        {!pending && <EyeOff className="h-4 w-4" />} Hide results
      </Button>
    );
  }
  return (
    <ConfirmButton
      title="Publish results?"
      description={
        pendingGrading > 0
          ? `${pendingGrading} attempt${pendingGrading === 1 ? " still has" : "s still have"} ungraded coding answers. Students will see their score so far.`
          : "Students will see their scores, the correct answers and your feedback."
      }
      confirmLabel="Publish results"
      onConfirm={publish}
    >
      <Button loading={pending}>
        {!pending && <Send className="h-4 w-4" />} Publish results
      </Button>
    </ConfirmButton>
  );
}
