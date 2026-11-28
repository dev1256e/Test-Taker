import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  answers,
  sectionAttempts,
  tests,
  type DsaExample,
  type Language,
  type McqOption,
  type StarterCode,
} from "@/db/schema";
import { getOrderedSections, getTestQuestions, syncAttempt } from "./attempt-engine";

/** What a student is allowed to see about a question during a test (no answers!). */
export type StudentQuestion = {
  id: string;
  type: "MCQ" | "DSA";
  marks: number;
  negativeMarks: number;
  prompt: string;
  options: McqOption[];
  multiSelect: boolean;
  title: string;
  examples: DsaExample[];
  constraints: string;
  starterCode: StarterCode;
};

export type StudentAnswer = {
  selectedOptionIds: string[];
  code: string;
  language: Language;
  markedForReview: boolean;
};

export type PlayerState = {
  attemptId: string;
  testId: string;
  testTitle: string;
  status: "IN_PROGRESS" | "SUBMITTED" | "AUTO_SUBMITTED";
  serverNow: string;
  attemptDeadline: string;
  currentSectionIndex: number;
  sections: { title: string; durationMinutes: number | null; questionCount: number; state: "done" | "current" | "upcoming" }[];
  current: { sectionId: string; title: string; deadlineAt: string; questions: StudentQuestion[] } | null;
  answers: Record<string, StudentAnswer>;
};

/** Loads (and lazily advances) an attempt owned by `studentId`. Returns null if not theirs. */
export async function getPlayerState(attemptId: string, studentId: string): Promise<PlayerState | null> {
  const attempt = await syncAttempt(attemptId);
  // Ownership check (nothing about someone else's attempt is ever returned).
  if (!attempt || attempt.studentId !== studentId) return null;

  // Everything else in one parallel round trip.
  const [[test], secs, allQ, sas, allAnswers] = await Promise.all([
    db.select({ id: tests.id, title: tests.title }).from(tests).where(eq(tests.id, attempt.testId)),
    getOrderedSections(attempt.testId),
    getTestQuestions(attempt.testId),
    db.select().from(sectionAttempts).where(eq(sectionAttempts.attemptId, attemptId)),
    attempt.status === "IN_PROGRESS" ? db.select().from(answers).where(eq(answers.attemptId, attemptId)) : Promise.resolve([]),
  ]);

  const idx = attempt.currentSectionIndex;
  const inProgress = attempt.status === "IN_PROGRESS";
  const currentSec = inProgress ? secs[idx] : undefined;

  let current: PlayerState["current"] = null;
  let answerMap: PlayerState["answers"] = {};

  if (currentSec) {
    const sa = sas.find((s) => s.sectionId === currentSec.id);
    const qs = allQ
      .filter((q) => q.sectionId === currentSec.id)
      .sort((a, b) => a.order - b.order)
      .map<StudentQuestion>((q) => ({
        id: q.id,
        type: q.type,
        marks: q.marks,
        negativeMarks: q.negativeMarks,
        prompt: q.prompt,
        options: q.type === "MCQ" ? q.options.filter((o) => o.text.trim()) : [],
        multiSelect: q.multiSelect,
        title: q.title,
        examples: q.examples,
        constraints: q.constraints,
        starterCode: q.starterCode,
      }));
    current = {
      sectionId: currentSec.id,
      title: currentSec.title,
      deadlineAt: (sa?.deadlineAt ?? attempt.deadlineAt).toISOString(),
      questions: qs,
    };
    const qIds = new Set(qs.map((q) => q.id));
    const ans = allAnswers.filter((a) => qIds.has(a.questionId));
    answerMap = Object.fromEntries(
      ans.map((a) => [
        a.questionId,
        { selectedOptionIds: a.selectedOptionIds, code: a.code, language: a.language, markedForReview: a.markedForReview },
      ]),
    );
  }

  return {
    attemptId,
    testId: attempt.testId,
    testTitle: test?.title ?? "Test",
    status: attempt.status,
    serverNow: new Date().toISOString(),
    attemptDeadline: attempt.deadlineAt.toISOString(),
    currentSectionIndex: idx,
    sections: secs.map((s, i) => ({
      title: s.title,
      durationMinutes: s.durationMinutes,
      questionCount: allQ.filter((q) => q.sectionId === s.id).length,
      state: !inProgress || i < idx ? "done" : i === idx ? "current" : "upcoming",
    })),
    current,
    answers: answerMap,
  };
}
