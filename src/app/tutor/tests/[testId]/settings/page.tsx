import { Lock } from "lucide-react";
import { Alert } from "@/components/ui";
import { TestForm } from "@/components/test-builder/test-form";
import { loadFullTest } from "@/lib/loaders";
import { isTestEditable } from "@/lib/test-validation";
import { buildInstructionContext } from "@/lib/instructions";

export const dynamic = "force-dynamic";

export default async function TestSettingsPage({ params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params;
  const { test, sections, questions } = await loadFullTest(testId);
  const editable = isTestEditable(test);
  const previewCtx = questions.length ? buildInstructionContext(test.durationMinutes, sections, questions) : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {!editable && (
        <Alert tone="info" icon={<Lock className="h-4 w-4" />}>
          The test window has opened, so these settings are locked.
        </Alert>
      )}
      <TestForm
        disabled={!editable}
        previewCtx={previewCtx}
        initial={{
          id: test.id,
          title: test.title,
          description: test.description,
          instructions: test.instructions,
          testType: test.testType,
          instructionPreset: test.instructionPreset,
          instructionPoints: test.instructionPoints,
          durationMinutes: test.durationMinutes,
          windowStart: test.windowStart.toISOString(),
          windowEnd: test.windowEnd.toISOString(),
        }}
      />
    </div>
  );
}
