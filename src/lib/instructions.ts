/**
 * Standard exam-style instructions. The tutor ticks points (or picks a preset); each point
 * knows when it applies, and some fill in real values from the test (duration, marking, …).
 */
import { formatDuration, formatMarks } from "./utils";
import type { TestType } from "./test-shape";

export type InstructionContext = {
  durationMinutes: number;
  sectionCount: number;
  timedSectionCount: number;
  questionCount: number;
  totalMarks: number;
  hasMcq: boolean;
  hasDsa: boolean;
  hasMultiSelect: boolean;
  /** Same marks on every MCQ → that value, otherwise null. */
  uniformMcqMarks: number | null;
  /** Same negative marks on every MCQ → that value (0 = none), otherwise null. */
  uniformNegative: number | null;
  anyNegative: boolean;
};

export type InstructionGroup = "general" | "sections" | "marking" | "coding" | "conduct";

export const GROUP_LABELS: Record<InstructionGroup, string> = {
  general: "General",
  sections: "Sections & navigation",
  marking: "Marking scheme",
  coding: "Coding questions",
  conduct: "Conduct & proctoring",
};

type Point = {
  id: string;
  group: InstructionGroup;
  /** Short label shown in the tutor's checklist. */
  label: string;
  text: (ctx: InstructionContext) => string;
  applies?: (ctx: InstructionContext) => boolean;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const INSTRUCTION_POINTS: Point[] = [
  // ---------- General ----------
  {
    id: "g_timer",
    group: "general",
    label: "Duration & timer",
    text: (c) => `The test lasts **${formatDuration(c.durationMinutes)}**. The timer starts when you click **Start test** and keeps running even if you close the page.`,
  },
  {
    id: "g_autosubmit",
    group: "general",
    label: "Auto-submit when time ends",
    text: () => "Your test is submitted automatically when the time is up. You can also submit earlier.",
  },
  {
    id: "g_window",
    group: "general",
    label: "Start window",
    text: () => "You can start any time while the test is open, but you must finish before it closes. If you start late, you get less time.",
  },
  {
    id: "g_autosave",
    group: "general",
    label: "Autosave & resume",
    text: () => "Answers are saved automatically. If your browser closes, open the test again to continue where you left off.",
  },
  {
    id: "g_once",
    group: "general",
    label: "One attempt only",
    text: () => "You can attempt this test only **once**.",
  },
  {
    id: "g_device",
    group: "general",
    label: "Use a laptop & stable internet",
    text: () => "Use a laptop or desktop with a stable internet connection for the best experience.",
  },
  // ---------- Sections & navigation ----------
  {
    id: "s_order",
    group: "sections",
    label: "Sections in order",
    applies: (c) => c.sectionCount > 1,
    text: (c) => `The test has **${plural(c.sectionCount, "section")}**, taken in order. You can move freely between questions inside the current section.`,
  },
  {
    id: "s_lock",
    group: "sections",
    label: "Finished sections lock",
    applies: (c) => c.sectionCount > 1,
    text: () => "When a section ends, because its time runs out or you finish it, it is **locked** and you cannot go back to it.",
  },
  {
    id: "s_timed",
    group: "sections",
    label: "Section time limits",
    applies: (c) => c.sectionCount > 1 && c.timedSectionCount > 0,
    text: () => "Sections with a fixed time end automatically when their timer reaches zero, and the next section starts.",
  },
  {
    id: "n_palette",
    group: "sections",
    label: "Question palette",
    applies: (c) => c.questionCount > 1,
    text: () => "Use the question palette to jump between questions. **Green** = answered, **white** = not answered, **gold dot** = marked for review.",
  },
  {
    id: "n_review",
    group: "sections",
    label: "Mark for review",
    applies: (c) => c.questionCount > 1,
    text: () => "Use **Mark for review** to flag questions you want to revisit. Marked questions are still evaluated if answered.",
  },
  // ---------- Marking ----------
  {
    id: "m_scheme",
    group: "marking",
    label: "MCQ marking (auto-filled)",
    applies: (c) => c.hasMcq,
    text: (c) => {
      if (c.uniformMcqMarks != null && c.uniformNegative != null) {
        const neg = c.uniformNegative > 0 ? `**−${formatMarks(c.uniformNegative)}** for a wrong answer` : "**no negative marking**";
        return `Each MCQ carries **+${formatMarks(c.uniformMcqMarks)}** for a correct answer, ${neg}, and 0 if left unanswered.`;
      }
      return c.anyNegative
        ? "Marks are shown next to each question. Some MCQs have **negative marking** for wrong answers (shown in red). Unanswered questions get 0."
        : "Marks are shown next to each question. There is **no negative marking**.";
    },
  },
  {
    id: "m_multi",
    group: "marking",
    label: "Multiple-correct rule",
    applies: (c) => c.hasMultiSelect,
    text: () => "For questions marked *Select all that apply*, you get marks only if you select **exactly** the correct options.",
  },
  {
    id: "m_total",
    group: "marking",
    label: "Total marks (auto-filled)",
    text: (c) => `The test has **${plural(c.questionCount, "question")}** and carries **${formatMarks(c.totalMarks)} marks** in total.`,
  },
  {
    id: "m_results",
    group: "marking",
    label: "When results appear",
    text: (c) =>
      c.hasDsa
        ? "Results are shared after your tutor has reviewed the coding answers."
        : "Results are shared when your tutor publishes them.",
  },
  // ---------- Coding ----------
  {
    id: "c_lang",
    group: "coding",
    label: "Languages",
    applies: (c) => c.hasDsa,
    text: () => "Coding questions can be answered in **C++, Java or Python**. Choose the language from the editor's dropdown.",
  },
  {
    id: "c_norun",
    group: "coding",
    label: "Code is not run",
    applies: (c) => c.hasDsa,
    text: () => "Your code is **not run**. Your tutor reads and grades it, so write clean, readable code and briefly comment your approach.",
  },
  {
    id: "c_partial",
    group: "coding",
    label: "Partial marks possible",
    applies: (c) => c.hasDsa,
    text: () => "Partial marks may be given for a correct approach even if the code is incomplete.",
  },
  {
    id: "c_switch",
    group: "coding",
    label: "Switching language resets code",
    applies: (c) => c.hasDsa,
    text: () => "Switching language replaces your code with that language's starter template.",
  },
  // ---------- Conduct ----------
  {
    id: "p_fullscreen",
    group: "conduct",
    label: "Fullscreen required",
    text: () => "The test runs in **fullscreen** (on iPad and iPhone, which can't stay fullscreen while typing, just stay on the page). Leaving fullscreen is recorded.",
  },
  {
    id: "p_tabs",
    group: "conduct",
    label: "Tab switches recorded",
    text: () => "Switching to another tab or app is **recorded** and shown to your tutor.",
  },
  {
    id: "p_copy",
    group: "conduct",
    label: "Copy/paste disabled",
    text: () => "Copy, paste and right-click are disabled during the test.",
  },
  {
    id: "p_one_device",
    group: "conduct",
    label: "One tab, one device",
    text: () => "Use only **one browser tab and one device**. Opening the test anywhere else is detected.",
  },
  {
    id: "p_honesty",
    group: "conduct",
    label: "No outside help",
    text: () => "Do not use outside help, notes or other people. Unfair means may cancel your attempt.",
  },
];

const ALL = INSTRUCTION_POINTS.map((p) => p.id);
const without = (...ids: string[]) => ALL.filter((id) => !ids.includes(id));

export const PRESETS: { id: string; label: string; description: string; points: string[] }[] = [
  { id: "standard", label: "Standard exam", description: "Full exam rules: timing, sections, marking, coding and proctoring.", points: ALL },
  {
    id: "mcq_quiz",
    label: "MCQ quiz",
    description: "Focused on timing, navigation and the marking scheme.",
    points: without("g_device", "c_lang", "c_norun", "c_partial", "c_switch"),
  },
  {
    id: "coding_round",
    label: "Coding round",
    description: "Emphasises languages, code review and partial marks.",
    points: without("n_review", "m_multi"),
  },
  {
    id: "practice",
    label: "Practice test",
    description: "Light and friendly: just the essentials.",
    points: ["g_timer", "g_autosubmit", "g_autosave", "n_palette", "m_scheme", "m_total", "c_lang", "c_norun", "p_fullscreen", "p_tabs"],
  },
];

export function defaultPresetFor(testType: TestType): string {
  return testType === "MCQ" ? "mcq_quiz" : testType === "DSA" ? "coding_round" : "standard";
}

export function presetPoints(presetId: string): string[] {
  return PRESETS.find((p) => p.id === presetId)?.points ?? ALL;
}

export type ResolvedGroup = { group: InstructionGroup; label: string; items: string[] };

/** The ticked points that apply to this test, grouped in display order. */
export function resolveInstructions(pointIds: string[], ctx: InstructionContext): ResolvedGroup[] {
  const chosen = new Set(pointIds);
  const groups: ResolvedGroup[] = [];
  for (const group of Object.keys(GROUP_LABELS) as InstructionGroup[]) {
    const items = INSTRUCTION_POINTS.filter((p) => p.group === group && chosen.has(p.id) && (p.applies?.(ctx) ?? true)).map((p) =>
      p.text(ctx),
    );
    if (items.length) groups.push({ group, label: GROUP_LABELS[group], items });
  }
  return groups;
}

/** Which checklist points are relevant for a test type (used to grey out the rest in the builder). */
export function pointAppliesToType(pointId: string, testType: TestType): boolean {
  const p = INSTRUCTION_POINTS.find((x) => x.id === pointId);
  if (!p) return false;
  if (p.group === "coding") return testType !== "MCQ";
  if (p.id === "m_scheme" || p.id === "m_multi") return testType !== "DSA";
  return true;
}

export function buildInstructionContext(
  durationMinutes: number,
  sections: { id: string; durationMinutes: number | null }[],
  questions: { type: "MCQ" | "DSA"; marks: number; negativeMarks: number; multiSelect: boolean }[],
): InstructionContext {
  const mcqs = questions.filter((q) => q.type === "MCQ");
  const same = (vals: number[]) => (vals.length && vals.every((v) => v === vals[0]) ? vals[0] : null);
  return {
    durationMinutes,
    sectionCount: sections.length,
    timedSectionCount: sections.filter((s) => s.durationMinutes != null).length,
    questionCount: questions.length,
    totalMarks: questions.reduce((s, q) => s + q.marks, 0),
    hasMcq: mcqs.length > 0,
    hasDsa: questions.some((q) => q.type === "DSA"),
    hasMultiSelect: mcqs.some((q) => q.multiSelect),
    uniformMcqMarks: same(mcqs.map((q) => q.marks)),
    uniformNegative: same(mcqs.map((q) => q.negativeMarks)),
    anyNegative: mcqs.some((q) => q.negativeMarks > 0),
  };
}
