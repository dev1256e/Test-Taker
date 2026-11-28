import { describe, expect, it } from "vitest";
import {
  advanceProgress,
  computeAttemptDeadline,
  computeSectionDeadline,
  windowState,
  withinGrace,
} from "./timing";

const t = (min: number) => new Date(Date.UTC(2026, 0, 1, 18, 0) + min * 60_000);

describe("deadlines", () => {
  it("attempt deadline is start + duration when the window allows it", () => {
    expect(computeAttemptDeadline(t(0), 60, t(120))).toEqual(t(60));
  });
  it("attempt deadline is capped at the window end", () => {
    expect(computeAttemptDeadline(t(119), 60, t(120))).toEqual(t(120));
  });
  it("section deadline is capped at the attempt deadline", () => {
    expect(computeSectionDeadline(t(50), 20, t(60))).toEqual(t(60));
    expect(computeSectionDeadline(t(10), 20, t(60))).toEqual(t(30));
  });
  it("untimed section runs until the attempt deadline", () => {
    expect(computeSectionDeadline(t(10), null, t(60))).toEqual(t(60));
  });
});

describe("advanceProgress", () => {
  const sections = [
    { id: "s1", durationMinutes: 20 },
    { id: "s2", durationMinutes: 30 },
    { id: "s3", durationMinutes: null },
  ];

  it("does nothing while the current section is still running", () => {
    const r = advanceProgress({
      now: t(10),
      attemptDeadline: t(60),
      currentSectionIndex: 0,
      sections,
      current: { sectionId: "s1", deadlineAt: t(20), endedAt: null },
    });
    expect(r).toMatchObject({ closes: [], opens: [], newIndex: 0, finished: false });
  });

  it("rolls over to the next section starting at the previous deadline", () => {
    const r = advanceProgress({
      now: t(25),
      attemptDeadline: t(60),
      currentSectionIndex: 0,
      sections,
      current: { sectionId: "s1", deadlineAt: t(20), endedAt: null },
    });
    expect(r.closes).toEqual([{ sectionId: "s1", endedAt: t(20) }]);
    expect(r.opens).toEqual([{ sectionId: "s2", startedAt: t(20), deadlineAt: t(50) }]);
    expect(r.newIndex).toBe(1);
    expect(r.finished).toBe(false);
  });

  it("skips several expired sections when the student was away", () => {
    const r = advanceProgress({
      now: t(55),
      attemptDeadline: t(60),
      currentSectionIndex: 0,
      sections,
      current: { sectionId: "s1", deadlineAt: t(20), endedAt: null },
    });
    expect(r.newIndex).toBe(2);
    expect(r.opens.at(-1)).toEqual({ sectionId: "s3", startedAt: t(50), deadlineAt: t(60) });
    expect(r.finished).toBe(false);
  });

  it("finishes the attempt when the overall deadline has passed", () => {
    const r = advanceProgress({
      now: t(61),
      attemptDeadline: t(60),
      currentSectionIndex: 2,
      sections,
      current: { sectionId: "s3", deadlineAt: t(60), endedAt: null },
    });
    expect(r.finished).toBe(true);
    expect(r.finishedAt).toEqual(t(60));
    expect(r.closes).toEqual([{ sectionId: "s3", endedAt: t(60) }]);
  });

  it("finishes when the last timed section expires", () => {
    const r = advanceProgress({
      now: t(31),
      attemptDeadline: t(60),
      currentSectionIndex: 1,
      sections: sections.slice(0, 2),
      current: { sectionId: "s2", deadlineAt: t(30), endedAt: null },
    });
    expect(r.finished).toBe(true);
    expect(r.newIndex).toBe(2);
  });
});

describe("helpers", () => {
  it("grace period accepts slightly-late saves", () => {
    expect(withinGrace(new Date(t(10).getTime() + 3_000), t(10))).toBe(true);
    expect(withinGrace(new Date(t(10).getTime() + 6_000), t(10))).toBe(false);
  });
  it("window state", () => {
    expect(windowState(t(-1), t(0), t(10))).toBe("UPCOMING");
    expect(windowState(t(5), t(0), t(10))).toBe("LIVE");
    expect(windowState(t(10), t(0), t(10))).toBe("CLOSED");
  });
});
