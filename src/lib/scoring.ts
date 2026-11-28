/**
 * Scoring rules.
 * - MCQ single: correct -> +marks, wrong -> -negativeMarks, unanswered -> 0
 * - MCQ multi:  selected set exactly equals correct set -> +marks,
 *               otherwise (if anything selected) -> -negativeMarks, nothing selected -> 0
 * - DSA: tutor enters marks. An empty DSA answer counts as 0 and needs no grading.
 */

export type ScorableMcq = {
  marks: number;
  negativeMarks: number;
  correctOptionIds: string[];
  multiSelect: boolean;
};

export function scoreMcq(q: ScorableMcq, selected: string[]): number {
  const picked = Array.from(new Set(selected));
  if (picked.length === 0) return 0;
  const penalty = q.negativeMarks > 0 ? -q.negativeMarks : 0;
  const correct = new Set(q.correctOptionIds);
  if (!q.multiSelect) {
    if (picked.length !== 1) return penalty;
    return correct.has(picked[0]) ? q.marks : penalty;
  }
  const exact = picked.length === correct.size && picked.every((id) => correct.has(id));
  return exact ? q.marks : penalty;
}

export type TotalsQuestion = { id: string; type: "MCQ" | "DSA"; marks: number };
export type TotalsAnswer = {
  questionId: string;
  code: string;
  autoScore: number | null;
  tutorMarks: number | null;
};

export function isDsaAnswerEmpty(code: string | null | undefined): boolean {
  return !code || code.trim().length === 0;
}

export function computeTotals(questions: TotalsQuestion[], answers: TotalsAnswer[]) {
  const byQ = new Map(answers.map((a) => [a.questionId, a]));
  let mcqScore = 0;
  let dsaScore = 0;
  let pendingDsa = 0;
  for (const q of questions) {
    const a = byQ.get(q.id);
    if (q.type === "MCQ") {
      mcqScore += a?.autoScore ?? 0;
    } else {
      if (!a || isDsaAnswerEmpty(a.code)) continue; // counts as 0
      if (a.tutorMarks == null) pendingDsa += 1;
      else dsaScore += a.tutorMarks;
    }
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    mcqScore: round(mcqScore),
    dsaScore: round(dsaScore),
    totalScore: round(mcqScore + dsaScore),
    pendingDsa,
    gradingComplete: pendingDsa === 0,
  };
}

export function maxMarks(questions: { marks: number }[]): number {
  return questions.reduce((s, q) => s + q.marks, 0);
}
