"use client";

import { addSection, deleteTest, publishTest, unpublishTest } from "@/actions/tests";
import { Alert, Button } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { Plus } from "lucide-react";

export function PublishPanel({
  testId,
  status,
  problems,
  editable,
  hasAttempts,
}: {
  testId: string;
  status: "DRAFT" | "PUBLISHED";
  problems: string[];
  editable: boolean;
  hasAttempts: boolean;
}) {
  const { run, pending, error } = useAction();
  return (
    <div className="space-y-3">
      {status === "DRAFT" ? (
        problems.length ? (
          <Alert tone="warning">
            <div className="mb-1 font-medium">Fix these before publishing:</div>
            <ul className="list-disc space-y-0.5 pl-5">
              {problems.slice(0, 8).map((p) => (
                <li key={p}>{p}</li>
              ))}
              {problems.length > 8 && <li>…and {problems.length - 8} more</li>}
            </ul>
          </Alert>
        ) : (
          <Alert tone="success">This test is ready to publish.</Alert>
        )
      ) : (
        <Alert tone="info">
          Published. Assigned students can see it on their dashboard.
          {editable ? " You can still edit it until the window opens." : " The window has opened, so questions are locked."}
        </Alert>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        {status === "DRAFT" ? (
          <Button disabled={pending || problems.length > 0} onClick={() => run(() => publishTest(testId))}>
            Publish test
          </Button>
        ) : (
          !hasAttempts && (
            <Button variant="outline" disabled={pending} onClick={() => run(() => unpublishTest(testId))}>
              Move back to draft
            </Button>
          )
        )}
        {editable && (
          <Button variant="outline" disabled={pending} onClick={() => run(() => addSection(testId))}>
            <Plus className="h-4 w-4" /> Add section
          </Button>
        )}
        <Button
          variant="ghost"
          className="text-rose-600"
          disabled={pending}
          onClick={() =>
            confirm(hasAttempts ? "Students have taken this test. Delete it AND all their results?" : "Delete this test?") &&
            run(() => deleteTest(testId), { refresh: false })
          }
        >
          Delete test
        </Button>
      </div>
    </div>
  );
}
