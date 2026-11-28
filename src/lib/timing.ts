/**
 * Pure timing rules for attempts and sections. The server is authoritative:
 * the client timer only *displays* these deadlines.
 *
 * - Attempt deadline  = min(startedAt + test.durationMinutes, test.windowEnd)
 * - Section deadline  = min(sectionStart + section.durationMinutes, attemptDeadline)
 *                       (untimed sections run until the attempt deadline)
 * - Sections are strict and in order. When a section expires while the student is
 *   away, the next section starts at the expired section's deadline: time keeps running.
 */

export const GRACE_MS = 5_000;

const MINUTE = 60_000;

export function minDate(a: Date, b: Date): Date {
  return a.getTime() <= b.getTime() ? a : b;
}

export function computeAttemptDeadline(
  startedAt: Date,
  durationMinutes: number,
  windowEnd: Date,
): Date {
  return minDate(new Date(startedAt.getTime() + durationMinutes * MINUTE), windowEnd);
}

export function computeSectionDeadline(
  sectionStart: Date,
  sectionDurationMinutes: number | null,
  attemptDeadline: Date,
): Date {
  if (sectionDurationMinutes == null) return attemptDeadline;
  return minDate(
    new Date(sectionStart.getTime() + sectionDurationMinutes * MINUTE),
    attemptDeadline,
  );
}

export type TimedSection = { id: string; durationMinutes: number | null };
export type OpenSection = { sectionId: string; startedAt: Date; deadlineAt: Date };

export type ProgressInput = {
  now: Date;
  attemptDeadline: Date;
  currentSectionIndex: number;
  sections: TimedSection[]; // ordered
  /** The currently open section attempt (for sections[currentSectionIndex]), if any. */
  current: { sectionId: string; deadlineAt: Date; endedAt: Date | null } | null;
};

export type ProgressResult = {
  /** Section attempts to close (sectionId + endedAt). */
  closes: { sectionId: string; endedAt: Date }[];
  /** Section attempts to create. */
  opens: OpenSection[];
  newIndex: number;
  /** True when the attempt should be finalized. */
  finished: boolean;
  finishedAt: Date | null;
};

/**
 * Moves an attempt forward past every deadline that has passed by `now`.
 * Expired sections are closed at their own deadline, and the next section opens at
 * that moment. If the attempt deadline has passed, or there are no sections left,
 * the attempt is finished.
 */
export function advanceProgress(input: ProgressInput): ProgressResult {
  const { now, attemptDeadline, sections } = input;
  const closes: ProgressResult["closes"] = [];
  const opens: OpenSection[] = [];
  let idx = input.currentSectionIndex;

  let current = input.current;
  if (!current && idx < sections.length) {
    // No open section yet (shouldn't normally happen): open it now.
    const startedAt = minDate(now, attemptDeadline);
    const deadlineAt = computeSectionDeadline(startedAt, sections[idx].durationMinutes, attemptDeadline);
    const open = { sectionId: sections[idx].id, startedAt, deadlineAt };
    opens.push(open);
    current = { sectionId: open.sectionId, deadlineAt, endedAt: null };
  }

  while (idx < sections.length && current && current.deadlineAt.getTime() <= now.getTime()) {
    closes.push({ sectionId: current.sectionId, endedAt: current.deadlineAt });
    const nextStart = current.deadlineAt;
    idx += 1;
    if (idx >= sections.length || nextStart.getTime() >= attemptDeadline.getTime()) {
      current = null;
      break;
    }
    const deadlineAt = computeSectionDeadline(nextStart, sections[idx].durationMinutes, attemptDeadline);
    opens.push({ sectionId: sections[idx].id, startedAt: nextStart, deadlineAt });
    current = { sectionId: sections[idx].id, deadlineAt, endedAt: null };
  }

  const attemptExpired = now.getTime() >= attemptDeadline.getTime();
  const noSectionsLeft = idx >= sections.length || current == null;

  if (attemptExpired && current) {
    closes.push({ sectionId: current.sectionId, endedAt: attemptDeadline });
    current = null;
  }

  const finished = attemptExpired || noSectionsLeft;
  return {
    closes,
    opens,
    newIndex: Math.min(idx, sections.length),
    finished,
    finishedAt: finished ? minDate(now, attemptDeadline) : null,
  };
}

/** Whether a save that arrives at `now` is still accepted for a section deadline. */
export function withinGrace(now: Date, deadline: Date): boolean {
  return now.getTime() <= deadline.getTime() + GRACE_MS;
}

export type WindowState = "UPCOMING" | "LIVE" | "CLOSED";

export function windowState(now: Date, windowStart: Date, windowEnd: Date): WindowState {
  if (now.getTime() < windowStart.getTime()) return "UPCOMING";
  if (now.getTime() >= windowEnd.getTime()) return "CLOSED";
  return "LIVE";
}
