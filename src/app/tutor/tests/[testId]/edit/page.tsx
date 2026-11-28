import { eq, sql } from "drizzle-orm";
import { Lock } from "lucide-react";
import { db } from "@/db";
import { attempts, testAssignments } from "@/db/schema";
import { Alert, Card, CardBody, CardHeader, CardTitle } from "@/components/ui";
import { SectionCard } from "@/components/test-builder/section-card";
import { AddSectionButton, PublishPanel } from "@/components/test-builder/publish-panel";
import { loadFullTest } from "@/lib/loaders";
import { isTestEditable, publishProblems } from "@/lib/test-validation";
import { testShape, shapeLabel } from "@/lib/test-shape";
import { formatDuration, formatMarks } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function BuildTestPage({ params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params;
  const [{ test, sections, questions }, [{ n: attemptCount }], [{ n: assignedCount }]] = await Promise.all([
    loadFullTest(testId),
    db.select({ n: sql<number>`count(*)::int` }).from(attempts).where(eq(attempts.testId, testId)),
    db.select({ n: sql<number>`count(*)::int` }).from(testAssignments).where(eq(testAssignments.testId, testId)),
  ]);

  const editable = isTestEditable(test);
  const problems = publishProblems(test, sections, questions);
  const shape = testShape(sections, questions);
  const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
  const timed = sections.reduce((s, x) => s + (x.durationMinutes ?? 0), 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-5">
        {!editable && (
          <Alert tone="info" icon={<Lock className="h-4 w-4" />}>
            The test window has opened, so questions are locked. Students may already be writing.
          </Alert>
        )}
        {sections.map((s, i) => (
          <SectionCard
            key={s.id}
            section={s}
            index={i}
            count={sections.length}
            questions={s.questions}
            readOnly={!editable}
            testType={test.testType}
          />
        ))}
        {editable && (
          <div className="flex flex-wrap items-center gap-3">
            <AddSectionButton testId={test.id} single={sections.length <= 1} />
            {sections.length <= 1 && (
              <span className="text-xs text-stone-500">Use sections to split the test into parts, e.g. Aptitude then Coding, each with its own timer.</span>
            )}
          </div>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card>
          <CardHeader>
            <CardTitle>Publish</CardTitle>
          </CardHeader>
          <CardBody>
            <PublishPanel
              testId={test.id}
              status={test.status}
              problems={problems}
              editable={editable}
              hasAttempts={attemptCount > 0}
              assignedCount={assignedCount}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <CardBody>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <Stat label="Type" value={shapeLabel(shape, test.testType)} />
              <Stat label="Duration" value={formatDuration(test.durationMinutes)} />
              <Stat label="Questions" value={String(questions.length)} />
              <Stat label="Total marks" value={formatMarks(totalMarks)} />
              {sections.length > 1 && <Stat label="Sections" value={String(sections.length)} />}
              {sections.length > 1 && <Stat label="Fixed section time" value={timed ? formatDuration(timed) : "None"} />}
            </dl>
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-stone-500">{label}</dt>
      <dd className="font-medium text-stone-900">{value}</dd>
    </div>
  );
}
