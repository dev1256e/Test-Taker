import { describe, expect, it } from "vitest";
import { buildInstructionContext, defaultPresetFor, presetPoints, resolveInstructions } from "./instructions";
import { testShape } from "./test-shape";

const mixedCtx = buildInstructionContext(
  90,
  [
    { id: "s1", durationMinutes: 30 },
    { id: "s2", durationMinutes: null },
  ],
  [
    { type: "MCQ", marks: 4, negativeMarks: 1, multiSelect: false },
    { type: "MCQ", marks: 4, negativeMarks: 1, multiSelect: true },
    { type: "DSA", marks: 10, negativeMarks: 0, multiSelect: false },
  ],
);

const mcqOnlyCtx = buildInstructionContext(
  20,
  [{ id: "s1", durationMinutes: null }],
  [
    { type: "MCQ", marks: 2, negativeMarks: 0, multiSelect: false },
    { type: "MCQ", marks: 2, negativeMarks: 0, multiSelect: false },
  ],
);

const flat = (groups: ReturnType<typeof resolveInstructions>) => groups.flatMap((g) => g.items).join("\n");

describe("resolveInstructions", () => {
  it("fills marking and duration from the test", () => {
    const text = flat(resolveInstructions(presetPoints("standard"), mixedCtx));
    expect(text).toContain("1 h 30 min");
    expect(text).toContain("**+4** for a correct answer, **−1** for a wrong answer");
    expect(text).toContain("**3 questions** and carries **18 marks**");
  });

  it("includes section and coding rules only when they apply", () => {
    const mixed = resolveInstructions(presetPoints("standard"), mixedCtx).map((g) => g.group);
    expect(mixed).toEqual(["general", "sections", "marking", "coding", "conduct"]);

    const quiz = flat(resolveInstructions(presetPoints("standard"), mcqOnlyCtx));
    expect(quiz).not.toMatch(/C\+\+|locked|sections\*\*/);
    expect(quiz).toContain("**no negative marking**");
    expect(quiz).not.toContain("Select all that apply");
  });

  it("respects the tutor's unticked points", () => {
    const text = flat(resolveInstructions(["g_timer"], mixedCtx));
    expect(text).toContain("The test lasts");
    expect(text).not.toContain("fullscreen");
  });

  it("describes varied marking generically", () => {
    const ctx = buildInstructionContext(30, [{ id: "s", durationMinutes: null }], [
      { type: "MCQ", marks: 1, negativeMarks: 0, multiSelect: false },
      { type: "MCQ", marks: 2, negativeMarks: 0.5, multiSelect: false },
    ]);
    expect(flat(resolveInstructions(["m_scheme"], ctx))).toContain("Some MCQs have **negative marking**");
  });

  it("picks a sensible default preset per test type", () => {
    expect(defaultPresetFor("MCQ")).toBe("mcq_quiz");
    expect(defaultPresetFor("DSA")).toBe("coding_round");
    expect(defaultPresetFor("MIXED")).toBe("standard");
  });
});

describe("testShape", () => {
  it("detects single-section single-type tests", () => {
    const s = testShape([{ id: "a" }], [{ sectionId: "a", type: "DSA" }]);
    expect(s).toMatchObject({ single: true, singleQuestion: true, onlyDsa: true, hasMcq: false });
  });
  it("detects mixed multi-section tests", () => {
    const s = testShape([{ id: "a" }, { id: "b" }], [{ sectionId: "a", type: "MCQ" }, { sectionId: "b", type: "DSA" }]);
    expect(s).toMatchObject({ single: false, hasMcq: true, hasDsa: true, onlyMcq: false, onlyDsa: false });
  });
});
