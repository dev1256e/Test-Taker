import type { Question, Section, Test } from "@/db/schema";

/** Problems that block publishing a test. Empty array = ready to publish. */
export function publishProblems(
  test: Pick<Test, "durationMinutes" | "windowStart" | "windowEnd"> & { testType?: Test["testType"] },
  secs: Pick<Section, "id" | "title" | "durationMinutes">[],
  qs: Pick<Question, "sectionId" | "type" | "prompt" | "title" | "options" | "correctOptionIds" | "multiSelect" | "marks">[],
  now = new Date(),
): string[] {
  const problems: string[] = [];
  if (test.windowEnd <= now) problems.push("The start window has already ended. Move it into the future.");
  if (test.windowEnd.getTime() - test.windowStart.getTime() < test.durationMinutes * 60_000)
    problems.push("The start window is shorter than the test duration.");
  if (secs.length === 0) problems.push("Add at least one section.");
  if (test.testType === "MCQ" && qs.some((q) => q.type === "DSA")) problems.push("This is an MCQ-only test but it has coding questions.");
  if (test.testType === "DSA" && qs.some((q) => q.type === "MCQ")) problems.push("This is a coding-only test but it has MCQs.");

  const timed = secs.reduce((s, x) => s + (x.durationMinutes ?? 0), 0);
  if (timed > test.durationMinutes)
    problems.push(`Section times add up to ${timed} min, more than the test duration (${test.durationMinutes} min).`);

  secs.forEach((s, i) => {
    const sq = qs.filter((q) => q.sectionId === s.id);
    const label = `Section ${i + 1} (“${s.title}”)`;
    if (sq.length === 0) problems.push(`${label} has no questions.`);
    sq.forEach((q, j) => {
      const ql = `${label}, Q${j + 1}`;
      if (q.type === "MCQ") {
        if (!q.prompt.trim()) problems.push(`${ql}: question text is empty.`);
        const filled = q.options.filter((o) => o.text.trim());
        if (filled.length < 2) problems.push(`${ql}: needs at least 2 options.`);
        const valid = q.correctOptionIds.filter((id) => q.options.some((o) => o.id === id));
        if (valid.length === 0) problems.push(`${ql}: mark the correct option.`);
        if (!q.multiSelect && valid.length > 1) problems.push(`${ql}: single-answer question has more than one correct option.`);
      } else {
        if (!q.title.trim()) problems.push(`${ql}: coding problem needs a title.`);
        if (!q.prompt.trim()) problems.push(`${ql}: problem statement is empty.`);
      }
      if (q.marks <= 0) problems.push(`${ql}: marks must be greater than 0.`);
    });
  });
  return problems;
}

/** Questions/sections can be changed while DRAFT, or before the window opens. */
export function isTestEditable(test: Pick<Test, "status" | "windowStart">, now = new Date()): boolean {
  return test.status === "DRAFT" || now < test.windowStart;
}
