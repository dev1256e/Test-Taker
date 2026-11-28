import { and, asc, eq, inArray, isNull, lt, lte, or } from "drizzle-orm";
import { db } from "@/db";
import {
  answers,
  attempts,
  questions,
  sectionAttempts,
  sections,
  type Attempt,
} from "@/db/schema";
import { advanceProgress, computeSectionDeadline, type ProgressResult } from "./timing";
import { computeTotals, scoreMcq } from "./scoring";

export async function getOrderedSections(testId: string) {
  return db
    .select()
    .from(sections)
    .where(eq(sections.testId, testId))
    .orderBy(asc(sections.order));
}

export async function getTestQuestions(testId: string) {
  const rows = await db
    .select({ q: questions, sectionOrder: sections.order })
    .from(questions)
    .innerJoin(sections, eq(questions.sectionId, sections.id))
    .where(eq(sections.testId, testId))
    .orderBy(asc(sections.order), asc(questions.order));
  return rows.map((r) => r.q);
}

async function getAttempt(attemptId: string) {
  const [a] = await db.select().from(attempts).where(eq(attempts.id, attemptId));
  return a ?? null;
}

async function applyProgress(attempt: Attempt, r: ProgressResult) {
  for (const c of r.closes) {
    await db
      .update(sectionAttempts)
      .set({ endedAt: c.endedAt })
      .where(
        and(
          eq(sectionAttempts.attemptId, attempt.id),
          eq(sectionAttempts.sectionId, c.sectionId),
          isNull(sectionAttempts.endedAt),
        ),
      );
  }
  if (r.opens.length) {
    await db
      .insert(sectionAttempts)
      .values(r.opens.map((o) => ({ attemptId: attempt.id, ...o })))
      .onConflictDoNothing();
  }
  if (r.newIndex > attempt.currentSectionIndex) {
    await db
      .update(attempts)
      .set({ currentSectionIndex: r.newIndex })
      .where(and(eq(attempts.id, attempt.id), lt(attempts.currentSectionIndex, r.newIndex)));
  }
}

/**
 * Lazy progression: moves the attempt past every deadline that has already passed.
 * Safe to call on every request (idempotent). Returns the fresh attempt row.
 */
export async function syncAttempt(attemptId: string, now = new Date()): Promise<Attempt | null> {
  const attempt = await getAttempt(attemptId);
  if (!attempt || attempt.status !== "IN_PROGRESS") return attempt;

  const secs = await getOrderedSections(attempt.testId);
  const sas = await db.select().from(sectionAttempts).where(eq(sectionAttempts.attemptId, attemptId));
  const currentSec = secs[attempt.currentSectionIndex];
  const currentSa = currentSec ? sas.find((s) => s.sectionId === currentSec.id) : undefined;

  const r = advanceProgress({
    now,
    attemptDeadline: attempt.deadlineAt,
    currentSectionIndex: attempt.currentSectionIndex,
    sections: secs.map((s) => ({ id: s.id, durationMinutes: s.durationMinutes })),
    current: currentSa
      ? {
          sectionId: currentSa.sectionId,
          // A section closed early (by the student) counts as expired at its endedAt.
          deadlineAt: currentSa.endedAt ?? currentSa.deadlineAt,
          endedAt: currentSa.endedAt,
        }
      : null,
  });

  if (r.closes.length || r.opens.length || r.newIndex !== attempt.currentSectionIndex) {
    await applyProgress(attempt, r);
  }
  if (r.finished) {
    await finalizeAttempt(attempt.id, "AUTO_SUBMITTED", r.finishedAt ?? now);
  }
  return getAttempt(attemptId);
}

/** Student clicks "Finish section" (or "Submit test" on the last section). */
export async function finishCurrentSection(attemptId: string, sectionIndex: number, now = new Date()) {
  const attempt = await syncAttempt(attemptId, now);
  if (!attempt || attempt.status !== "IN_PROGRESS") return attempt;
  if (attempt.currentSectionIndex !== sectionIndex) return attempt; // already moved on

  const secs = await getOrderedSections(attempt.testId);
  const current = secs[sectionIndex];
  if (current) {
    await db
      .update(sectionAttempts)
      .set({ endedAt: now })
      .where(
        and(
          eq(sectionAttempts.attemptId, attemptId),
          eq(sectionAttempts.sectionId, current.id),
          isNull(sectionAttempts.endedAt),
        ),
      );
  }
  const nextIndex = sectionIndex + 1;
  if (nextIndex < secs.length && now < attempt.deadlineAt) {
    const next = secs[nextIndex];
    await db
      .insert(sectionAttempts)
      .values({
        attemptId,
        sectionId: next.id,
        startedAt: now,
        deadlineAt: computeSectionDeadline(now, next.durationMinutes, attempt.deadlineAt),
      })
      .onConflictDoNothing();
    await db
      .update(attempts)
      .set({ currentSectionIndex: nextIndex })
      .where(and(eq(attempts.id, attemptId), eq(attempts.currentSectionIndex, sectionIndex)));
  } else {
    await db
      .update(attempts)
      .set({ currentSectionIndex: secs.length })
      .where(eq(attempts.id, attemptId));
    await finalizeAttempt(attemptId, "SUBMITTED", now);
  }
  return getAttempt(attemptId);
}

/** Scores MCQs, closes open sections, computes totals, and marks the attempt finished. */
export async function finalizeAttempt(
  attemptId: string,
  status: "SUBMITTED" | "AUTO_SUBMITTED",
  at: Date,
) {
  const attempt = await getAttempt(attemptId);
  if (!attempt || attempt.status !== "IN_PROGRESS") return;

  await db
    .update(sectionAttempts)
    .set({ endedAt: at })
    .where(and(eq(sectionAttempts.attemptId, attemptId), isNull(sectionAttempts.endedAt)));

  const qs = await getTestQuestions(attempt.testId);
  const ans = await db.select().from(answers).where(eq(answers.attemptId, attemptId));
  const qById = new Map(qs.map((q) => [q.id, q]));

  const scored = ans.map((a) => {
    const q = qById.get(a.questionId);
    if (q?.type !== "MCQ") return a;
    return { ...a, autoScore: scoreMcq(q, a.selectedOptionIds) };
  });

  for (const a of scored) {
    const q = qById.get(a.questionId);
    if (q?.type !== "MCQ") continue;
    await db
      .update(answers)
      .set({ autoScore: a.autoScore })
      .where(and(eq(answers.attemptId, attemptId), eq(answers.questionId, a.questionId)));
  }

  const totals = computeTotals(qs, scored);
  await db
    .update(attempts)
    .set({
      status,
      submittedAt: at,
      mcqScore: totals.mcqScore,
      dsaScore: totals.dsaScore,
      totalScore: totals.totalScore,
      gradingComplete: totals.gradingComplete,
    })
    .where(and(eq(attempts.id, attemptId), eq(attempts.status, "IN_PROGRESS")));
}

/** Recomputes totals after tutor grading. */
export async function recomputeTotals(attemptId: string) {
  const attempt = await getAttempt(attemptId);
  if (!attempt) return;
  const qs = await getTestQuestions(attempt.testId);
  const ans = await db.select().from(answers).where(eq(answers.attemptId, attemptId));
  const totals = computeTotals(qs, ans);
  await db
    .update(attempts)
    .set({
      mcqScore: totals.mcqScore,
      dsaScore: totals.dsaScore,
      totalScore: totals.totalScore,
      gradingComplete: totals.gradingComplete,
    })
    .where(eq(attempts.id, attemptId));
}

/** Syncs every in-progress attempt of a test whose deadline may have passed. */
export async function syncAttemptsForTest(testId: string) {
  // Only attempts where something has actually expired (test deadline or the open section's deadline).
  const now = new Date();
  const due = await db
    .selectDistinct({ id: attempts.id })
    .from(attempts)
    .leftJoin(sectionAttempts, and(eq(sectionAttempts.attemptId, attempts.id), isNull(sectionAttempts.endedAt)))
    .where(
      and(
        eq(attempts.testId, testId),
        eq(attempts.status, "IN_PROGRESS"),
        or(lte(attempts.deadlineAt, now), lte(sectionAttempts.deadlineAt, now)),
      ),
    );
  await Promise.all(due.map((a) => syncAttempt(a.id)));
}

export async function syncAttemptsByIds(ids: string[]) {
  if (!ids.length) return;
  const live = await db
    .select({ id: attempts.id })
    .from(attempts)
    .where(and(inArray(attempts.id, ids), eq(attempts.status, "IN_PROGRESS")));
  await Promise.all(live.map((a) => syncAttempt(a.id)));
}
