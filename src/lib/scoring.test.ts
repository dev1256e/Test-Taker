import { describe, expect, it } from "vitest";
import { computeTotals, scoreMcq } from "./scoring";

const single = { marks: 4, negativeMarks: 1, correctOptionIds: ["b"], multiSelect: false };
const multi = { marks: 4, negativeMarks: 2, correctOptionIds: ["a", "c"], multiSelect: true };

describe("scoreMcq", () => {
  it("single: correct / wrong / unanswered", () => {
    expect(scoreMcq(single, ["b"])).toBe(4);
    expect(scoreMcq(single, ["a"])).toBe(-1);
    expect(scoreMcq(single, [])).toBe(0);
  });
  it("single: no negative marking", () => {
    expect(scoreMcq({ ...single, negativeMarks: 0 }, ["a"])).toBe(0);
  });
  it("multi: exact match only", () => {
    expect(scoreMcq(multi, ["c", "a"])).toBe(4);
    expect(scoreMcq(multi, ["a"])).toBe(-2);
    expect(scoreMcq(multi, ["a", "b", "c"])).toBe(-2);
    expect(scoreMcq(multi, [])).toBe(0);
  });
  it("ignores duplicate ids", () => {
    expect(scoreMcq(multi, ["a", "a", "c"])).toBe(4);
  });
});

describe("computeTotals", () => {
  const questions = [
    { id: "m1", type: "MCQ" as const, marks: 4 },
    { id: "m2", type: "MCQ" as const, marks: 4 },
    { id: "d1", type: "DSA" as const, marks: 10 },
    { id: "d2", type: "DSA" as const, marks: 10 },
  ];

  it("pending DSA keeps grading incomplete", () => {
    const r = computeTotals(questions, [
      { questionId: "m1", code: "", autoScore: 4, tutorMarks: null },
      { questionId: "m2", code: "", autoScore: -1, tutorMarks: null },
      { questionId: "d1", code: "int main(){}", autoScore: null, tutorMarks: null },
    ]);
    expect(r).toMatchObject({ mcqScore: 3, dsaScore: 0, totalScore: 3, pendingDsa: 1, gradingComplete: false });
  });

  it("empty DSA answers count as 0 and need no grading", () => {
    const r = computeTotals(questions, [
      { questionId: "m1", code: "", autoScore: 4, tutorMarks: null },
      { questionId: "d1", code: "solve()", autoScore: null, tutorMarks: 7.5 },
      { questionId: "d2", code: "   ", autoScore: null, tutorMarks: null },
    ]);
    expect(r).toMatchObject({ mcqScore: 4, dsaScore: 7.5, totalScore: 11.5, gradingComplete: true });
  });
});
