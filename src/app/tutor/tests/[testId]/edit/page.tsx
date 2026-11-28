import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts } from "@/db/schema";
import { Alert, Card, CardBody, CardHeader } from "@/components/ui";
import { TestForm } from "@/components/test-builder/test-form";
import { SectionCard } from "@/components/test-builder/section-card";
import { PublishPanel } from "@/components/test-builder/publish-panel";
import { loadFullTest } from "@/lib/loaders";
import { isTestEditable, publishProblems } from "@/lib/test-validation";
import { formatDuration, formatMarks } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function EditTestPage({ params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params;
  const { test, sections, questions } = await loadFullTest(testId);
  const [{ n: attemptCount }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(attempts)
    .where(eq(attempts.testId, testId));

  const editable = isTestEditable(test);
  const problems = publishProblems(test, sections, questions);
  const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
  const timed = sections.reduce((s, x) => s + (x.durationMinutes ?? 0), 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {!editable && (
          <Alert tone="info">The test window has opened, so the questions are locked. Students may already be writing.</Alert>
        )}
        <Card>
          <CardHeader className="font-medium">Test details</CardHeader>
          <CardBody>
            <TestForm
              disabled={!editable}
              initial={{
                id: test.id,
                title: test.title,
                description: test.description,
                instructions: test.instructions,
                durationMinutes: test.durationMinutes,
                windowStart: test.windowStart.toISOString(),
                windowEnd: test.windowEnd.toISOString(),
              }}
            />
          </CardBody>
        </Card>
        {sections.map((s, i) => (
          <SectionCard key={s.id} section={s} index={i} count={sections.length} questions={s.questions} readOnly={!editable} />
        ))}
      </div>
      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <Card>
          <CardHeader className="font-medium">Summary</CardHeader>
          <CardBody className="space-y-1 text-sm text-stone-600">
            <div>Sections: {sections.length}</div>
            <div>
              Questions: {questions.length} ({questions.filter((q) => q.type === "MCQ").length} MCQ,{" "}
              {questions.filter((q) => q.type === "DSA").length} coding)
            </div>
            <div>Total marks: {formatMarks(totalMarks)}</div>
            <div>Duration: {formatDuration(test.durationMinutes)}</div>
            <div>Fixed section time: {timed ? formatDuration(timed) : "none"}</div>
          </CardBody>
        </Card>
        <Card>
          <CardHeader className="font-medium">Publish</CardHeader>
          <CardBody>
            <PublishPanel testId={test.id} status={test.status} problems={problems} editable={editable} hasAttempts={attemptCount > 0} />
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}
