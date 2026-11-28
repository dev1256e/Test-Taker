"use server";

import { and, eq, gt, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  answers,
  attempts,
  proctorEvents,
  questions,
  sectionAttempts,
  testAssignments,
  tests,
} from "@/db/schema";
import { requireStudent } from "@/lib/permissions";
import { answerInput, uuid } from "@/lib/validators";
import { computeAttemptDeadline, computeSectionDeadline, GRACE_MS, windowState, withinGrace } from "@/lib/timing";
import { finishCurrentSection, getOrderedSections, syncAttempt } from "@/lib/attempt-engine";
import { DEFAULT_STARTER } from "@/lib/utils";
import { getPlayerState, type PlayerState } from "@/lib/player-state";
import { looksPasted } from "@/lib/integrity";

const START_EARLY_MS = 3_000;

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; code?: "FINISHED" | "SECTION_ENDED" };

async function ownAttempt(attemptId: string, studentId: string) {
  if (!uuid.safeParse(attemptId).success) return null;
  const [a] = await db
    .select()
    .from(attempts)
    .where(and(eq(attempts.id, attemptId), eq(attempts.studentId, studentId)));
  return a ?? null;
}

export async function startAttempt(testId: string): Promise<Result<{ attemptId: string }>> {
  const user = await requireStudent();
  if (!uuid.safeParse(testId).success) return { ok: false, error: "Invalid test" };

  const [row] = await db
    .select({ test: tests })
    .from(testAssignments)
    .innerJoin(tests, eq(testAssignments.testId, tests.id))
    .where(and(eq(testAssignments.testId, testId), eq(testAssignments.studentId, user.id)));
  const test = row?.test;
  if (!test || test.status !== "PUBLISHED") return { ok: false, error: "This test is not available to you." };

  const [existing] = await db
    .select({ id: attempts.id })
    .from(attempts)
    .where(and(eq(attempts.testId, testId), eq(attempts.studentId, user.id)));
  if (existing) return { ok: true, attemptId: existing.id };

  // Accept a start up to 3 s early (device clocks drift); the timer still begins at the window start.
  const realNow = new Date();
  const ws = windowState(new Date(realNow.getTime() + START_EARLY_MS), test.windowStart, test.windowEnd);
  if (ws === "UPCOMING") return { ok: false, error: "This test hasn't opened yet." };
  const now = realNow < test.windowStart ? test.windowStart : realNow;
  if (ws === "CLOSED") return { ok: false, error: "The window for this test has closed." };

  const secs = await getOrderedSections(testId);
  if (!secs.length) return { ok: false, error: "This test has no sections." };

  const deadlineAt = computeAttemptDeadline(now, test.durationMinutes, test.windowEnd);
  const inserted = await db
    .insert(attempts)
    .values({ testId, studentId: user.id, startedAt: now, deadlineAt })
    .onConflictDoNothing()
    .returning({ id: attempts.id });

  let attemptId = inserted[0]?.id;
  if (!attemptId) {
    const [again] = await db
      .select({ id: attempts.id })
      .from(attempts)
      .where(and(eq(attempts.testId, testId), eq(attempts.studentId, user.id)));
    attemptId = again.id;
  } else {
    await db
      .insert(sectionAttempts)
      .values({
        attemptId,
        sectionId: secs[0].id,
        startedAt: now,
        deadlineAt: computeSectionDeadline(now, secs[0].durationMinutes, deadlineAt),
      })
      .onConflictDoNothing();
  }
  revalidatePath("/student", "layout");
  revalidatePath(`/tutor/tests/${testId}/results`);
  return { ok: true, attemptId };
}

export async function saveAnswer(
  attemptId: string,
  questionId: string,
  input: z.input<typeof answerInput>,
): Promise<Result> {
  const user = await requireStudent();
  const own = await ownAttempt(attemptId, user.id);
  if (!own) return { ok: false, error: "Attempt not found" };
  if (!uuid.safeParse(questionId).success) return { ok: false, error: "Invalid question" };
  const parsed = answerInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid answer" };

  const now = new Date();
  // Sync as of (now - grace) so a save that is a few seconds late still lands in its section.
  const attempt = await syncAttempt(attemptId, new Date(now.getTime() - GRACE_MS));
  if (!attempt || attempt.status !== "IN_PROGRESS")
    return { ok: false, error: "This test has been submitted.", code: "FINISHED" };

  const secs = await getOrderedSections(attempt.testId);
  const current = secs[attempt.currentSectionIndex];
  const [q] = await db.select().from(questions).where(eq(questions.id, questionId));
  if (!q || !current || q.sectionId !== current.id)
    return { ok: false, error: "This section has ended.", code: "SECTION_ENDED" };

  const [sa] = await db
    .select()
    .from(sectionAttempts)
    .where(and(eq(sectionAttempts.attemptId, attemptId), eq(sectionAttempts.sectionId, current.id)));
  if (!sa || sa.endedAt || !withinGrace(now, sa.deadlineAt) || !withinGrace(now, attempt.deadlineAt))
    return { ok: false, error: "This section has ended.", code: "SECTION_ENDED" };

  // Integrity: answers arriving while the heartbeat has gone silent means it was blocked.
  const lastBeat = attempt.lastHeartbeatAt ?? attempt.startedAt;
  if (
    now.getTime() - lastBeat.getTime() > HEARTBEAT_SILENCE_MS &&
    (!attempt.heartbeatFlaggedAt || attempt.heartbeatFlaggedAt < lastBeat)
  ) {
    await db.update(attempts).set({ heartbeatFlaggedAt: now }).where(eq(attempts.id, attemptId));
    await flagAttempt(attemptId, "HEARTBEAT_MISSING");
  }

  const data = parsed.data;
  const set: Partial<typeof answers.$inferInsert> = { updatedAt: now };
  if (data.markedForReview !== undefined) set.markedForReview = data.markedForReview;

  if (q.type === "MCQ" && data.selectedOptionIds !== undefined) {
    const valid = new Set(q.options.map((o) => o.id));
    let picked = Array.from(new Set(data.selectedOptionIds.filter((id) => valid.has(id))));
    if (!q.multiSelect) picked = picked.slice(0, 1);
    set.selectedOptionIds = picked;
  }
  if (q.type === "DSA") {
    if (data.code !== undefined) {
      set.code = data.code;
      // Integrity: lots of code appearing faster than anyone types looks like a paste.
      const [prev] = await db
        .select({ code: answers.code, language: answers.language, updatedAt: answers.updatedAt })
        .from(answers)
        .where(and(eq(answers.attemptId, attemptId), eq(answers.questionId, questionId)));
      const lang = data.language ?? prev?.language ?? "cpp";
      const baseline = prev?.code.trim() ? prev.code : (q.starterCode[lang]?.trim() ? q.starterCode[lang]! : DEFAULT_STARTER[lang]);
      const added = data.code.length - baseline.length;
      const seconds = (now.getTime() - (prev?.updatedAt ?? attempt.startedAt).getTime()) / 1000;
      if (looksPasted(added, seconds)) {
        await flagAttempt(attemptId, "LARGE_INSERT");
      }
    }
    if (data.language !== undefined) set.language = data.language;
  }

  await db
    .insert(answers)
    .values({ attemptId, questionId, ...set })
    .onConflictDoUpdate({ target: [answers.attemptId, answers.questionId], set });
  return { ok: true };
}

/** Student finishes the current section (or submits on the last one). Returns the next state directly. */
export async function finishSection(
  attemptId: string,
  sectionIndex: number,
): Promise<Result<{ status: string; state: PlayerState | null }>> {
  const user = await requireStudent();
  const own = await ownAttempt(attemptId, user.id);
  if (!own) return { ok: false, error: "Attempt not found" };
  if (!Number.isInteger(sectionIndex) || sectionIndex < 0) return { ok: false, error: "Invalid section" };
  const a = await finishCurrentSection(attemptId, sectionIndex);
  const state = await getPlayerState(attemptId, user.id);
  return { ok: true, status: a?.status ?? "IN_PROGRESS", state };
}

/** Called by the client timer when a deadline passes: moves the attempt on and returns the new state. */
export async function advanceAttempt(attemptId: string): Promise<Result<{ state: PlayerState | null }>> {
  const user = await requireStudent();
  const own = await ownAttempt(attemptId, user.id);
  if (!own) return { ok: false, error: "Attempt not found" };
  const state = await getPlayerState(attemptId, user.id); // syncs deadlines first
  return { ok: true, state };
}

/** Lightweight status check (used as a fallback). */
export async function syncMyAttempt(attemptId: string): Promise<Result<{ status: string; index: number }>> {
  const user = await requireStudent();
  const own = await ownAttempt(attemptId, user.id);
  if (!own) return { ok: false, error: "Attempt not found" };
  const a = await syncAttempt(attemptId);
  return { ok: true, status: a?.status ?? own.status, index: a?.currentSectionIndex ?? own.currentSectionIndex };
}

// ---------- integrity / proctoring ----------

const HEARTBEAT_SILENCE_MS = 150_000; // > Chrome's 1-per-minute timer throttling in background tabs
const MULTI_TAB_WINDOW_MS = 60_000;

const heartbeatInput = z.object({
  instanceId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/),
  events: z.array(z.enum(["TAB_HIDDEN", "FULLSCREEN_EXIT", "PASTE_BLOCKED"])).max(30),
});

type ServerFlag = "MULTI_TAB" | "HEARTBEAT_MISSING" | "LARGE_INSERT";

async function flagAttempt(attemptId: string, type: ServerFlag) {
  // One transaction: the event and the counter always change together.
  await db.batch([
    db.insert(proctorEvents).values({ attemptId, type }),
    db
      .update(attempts)
      .set({ serverFlagCount: sql`${attempts.serverFlagCount} + 1` })
      .where(eq(attempts.id, attemptId)),
  ]);
}

/**
 * Sent by the test page every ~15 s and whenever a proctoring event happens.
 * Carries browser-side events and lets the server detect what the browser can't hide:
 * a second tab/device on the same attempt, and gaps where the page went silent.
 */
export async function heartbeat(
  attemptId: string,
  input: z.input<typeof heartbeatInput>,
): Promise<Result<{ status: string; index: number }>> {
  const user = await requireStudent();
  const own = await ownAttempt(attemptId, user.id);
  if (!own) return { ok: false, error: "Attempt not found" };
  const parsed = heartbeatInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid heartbeat" };

  const attempt = await syncAttempt(attemptId);
  if (!attempt || attempt.status !== "IN_PROGRESS")
    return { ok: true, status: attempt?.status ?? own.status, index: attempt?.currentSectionIndex ?? 0 };

  const now = new Date();
  const { instanceId, events } = parsed.data;
  const lastBeat = attempt.lastHeartbeatAt;

  // Page was closed / offline / heartbeat blocked for a long time (and not already flagged by saveAnswer).
  if (
    lastBeat &&
    now.getTime() - lastBeat.getTime() > HEARTBEAT_SILENCE_MS &&
    (!attempt.heartbeatFlaggedAt || attempt.heartbeatFlaggedAt < lastBeat)
  ) {
    await flagAttempt(attemptId, "HEARTBEAT_MISSING");
  }

  // Two pages alternating on the same attempt = second tab or device. (A refresh never switches back.)
  const switched = attempt.lastInstanceId && attempt.lastInstanceId !== instanceId;
  if (
    switched &&
    attempt.prevInstanceId === instanceId &&
    lastBeat &&
    now.getTime() - lastBeat.getTime() < MULTI_TAB_WINDOW_MS
  ) {
    const [recent] = await db
      .select({ at: proctorEvents.at })
      .from(proctorEvents)
      .where(
        and(
          eq(proctorEvents.attemptId, attemptId),
          eq(proctorEvents.type, "MULTI_TAB"),
          gt(proctorEvents.at, new Date(now.getTime() - 5 * 60_000)),
        ),
      )
      .limit(1);
    if (!recent) await flagAttempt(attemptId, "MULTI_TAB");
  }

  const counts = {
    tab: events.filter((e) => e === "TAB_HIDDEN").length,
    fs: events.filter((e) => e === "FULLSCREEN_EXIT").length,
    paste: events.filter((e) => e === "PASTE_BLOCKED").length,
  };
  if (events.length) {
    await db.insert(proctorEvents).values(events.map((type) => ({ attemptId, type })));
  }
  await db
    .update(attempts)
    .set({
      lastHeartbeatAt: now,
      ...(switched ? { prevInstanceId: attempt.lastInstanceId, lastInstanceId: instanceId } : {}),
      ...(!attempt.lastInstanceId ? { lastInstanceId: instanceId } : {}),
      ...(counts.tab ? { tabSwitchCount: sql`${attempts.tabSwitchCount} + ${counts.tab}` } : {}),
      ...(counts.fs ? { fullscreenExitCount: sql`${attempts.fullscreenExitCount} + ${counts.fs}` } : {}),
      ...(counts.paste ? { pasteBlockedCount: sql`${attempts.pasteBlockedCount} + ${counts.paste}` } : {}),
    })
    .where(eq(attempts.id, attemptId));

  return { ok: true, status: attempt.status, index: attempt.currentSectionIndex };
}
