/** What a test actually contains, so every screen can hide what doesn't apply. */
export type TestShape = {
  sectionCount: number;
  questionCount: number;
  single: boolean; // one section
  singleQuestion: boolean;
  hasMcq: boolean;
  hasDsa: boolean;
  onlyMcq: boolean;
  onlyDsa: boolean;
};

export function testShape(
  sections: { id: string }[],
  questions: { sectionId: string; type: "MCQ" | "DSA" }[],
): TestShape {
  const hasMcq = questions.some((q) => q.type === "MCQ");
  const hasDsa = questions.some((q) => q.type === "DSA");
  return {
    sectionCount: sections.length,
    questionCount: questions.length,
    single: sections.length <= 1,
    singleQuestion: questions.length === 1,
    hasMcq,
    hasDsa,
    onlyMcq: hasMcq && !hasDsa,
    onlyDsa: hasDsa && !hasMcq,
  };
}

export type TestType = "MIXED" | "MCQ" | "DSA";

export const TEST_TYPES: { id: TestType; label: string; short: string; description: string }[] = [
  { id: "MIXED", label: "Mixed", short: "MCQ + Coding", description: "Multiple-choice and coding questions, optionally in timed sections." },
  { id: "MCQ", label: "MCQ only", short: "MCQ", description: "A quiz of single- or multiple-correct questions. Scored automatically." },
  { id: "DSA", label: "Coding only", short: "Coding", description: "LeetCode-style problems answered in C++, Java or Python. You grade them." },
];

export function allowsType(testType: TestType, q: "MCQ" | "DSA"): boolean {
  return testType === "MIXED" || testType === q;
}

/** Label for a test based on what it contains (falls back to the chosen type when empty). */
export function shapeLabel(shape: Pick<TestShape, "hasMcq" | "hasDsa">, fallback: TestType = "MIXED"): string {
  if (shape.hasMcq && shape.hasDsa) return "MCQ + Coding";
  if (shape.hasMcq) return "MCQ";
  if (shape.hasDsa) return "Coding";
  return TEST_TYPES.find((t) => t.id === fallback)?.short ?? "Test";
}
