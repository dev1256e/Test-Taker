"use client";

import { setResultsPublished } from "@/actions/tests";
import { Alert, Button } from "@/components/ui";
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
  const { run, pending, error } = useAction();
  return (
    <div className="flex flex-wrap items-center gap-3">
      {published ? (
        <Button variant="outline" disabled={pending} onClick={() => run(() => setResultsPublished(testId, false))}>
          Hide results from students
        </Button>
      ) : (
        <Button
          disabled={pending}
          onClick={() => {
            if (pendingGrading > 0 && !window.confirm(`${pendingGrading} attempt(s) still have ungraded coding answers. Publish anyway?`)) return;
            run(() => setResultsPublished(testId, true));
          }}
        >
          Publish results
        </Button>
      )}
      {error && <Alert tone="error">{error}</Alert>}
    </div>
  );
}
