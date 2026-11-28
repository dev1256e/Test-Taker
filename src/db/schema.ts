import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["TUTOR", "STUDENT"]);
export const testStatusEnum = pgEnum("test_status", ["DRAFT", "PUBLISHED"]);
/** MIXED = MCQ + coding, MCQ = MCQ only, DSA = coding only. */
export const testTypeEnum = pgEnum("test_type", ["MIXED", "MCQ", "DSA"]);
export const questionTypeEnum = pgEnum("question_type", ["MCQ", "DSA"]);
export const attemptStatusEnum = pgEnum("attempt_status", [
  "IN_PROGRESS",
  "SUBMITTED",
  "AUTO_SUBMITTED",
]);
export const proctorEventEnum = pgEnum("proctor_event_type", [
  // reported by the browser
  "TAB_HIDDEN",
  "FULLSCREEN_EXIT",
  "PASTE_BLOCKED",
  // detected by the server (can't be switched off from the browser)
  "MULTI_TAB",
  "HEARTBEAT_MISSING",
  "LARGE_INSERT",
]);

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export type McqOption = { id: string; text: string };
export type DsaExample = { input: string; output: string; explanation?: string };
export type Language = "cpp" | "java" | "python";
export type StarterCode = Partial<Record<Language, string>>;

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name"),
  role: roleEnum("role").notNull().default("STUDENT"),
  /** scrypt hash, see src/lib/password.ts */
  passwordHash: text("password_hash"),
  /** Bumped on password change; sessions carrying an older value are rejected. */
  sessionVersion: integer("session_version").notNull().default(0),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: ts("locked_until"),
  /** One-time password-reset code issued by the tutor (stored hashed). */
  resetCodeHash: text("reset_code_hash"),
  resetCodeExpiresAt: ts("reset_code_expires_at"),
  resetCodeAttempts: integer("reset_code_attempts").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const tests = pgTable("tests", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  /** Tutor's own extra notes (markdown), shown after the standard instructions. */
  instructions: text("instructions").notNull().default(""),
  testType: testTypeEnum("test_type").notNull().default("MIXED"),
  /** Ids of the standard instruction points ticked by the tutor (see lib/instructions.ts). */
  instructionPoints: jsonb("instruction_points").$type<string[]>().notNull().default([]),
  instructionPreset: text("instruction_preset").notNull().default("standard"),
  durationMinutes: integer("duration_minutes").notNull(),
  windowStart: ts("window_start").notNull(),
  windowEnd: ts("window_end").notNull(),
  status: testStatusEnum("status").notNull().default("DRAFT"),
  resultsPublished: boolean("results_published").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const sections = pgTable(
  "sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    testId: uuid("test_id")
      .notNull()
      .references(() => tests.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    order: integer("order").notNull(),
    durationMinutes: integer("duration_minutes"),
  },
  (t) => [index("sections_test_idx").on(t.testId)],
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    order: integer("order").notNull(),
    type: questionTypeEnum("type").notNull(),
    marks: doublePrecision("marks").notNull().default(1),
    negativeMarks: doublePrecision("negative_marks").notNull().default(0),
    prompt: text("prompt").notNull().default(""),
    // MCQ
    options: jsonb("options").$type<McqOption[]>().notNull().default([]),
    correctOptionIds: jsonb("correct_option_ids").$type<string[]>().notNull().default([]),
    multiSelect: boolean("multi_select").notNull().default(false),
    // DSA
    title: text("title").notNull().default(""),
    examples: jsonb("examples").$type<DsaExample[]>().notNull().default([]),
    constraints: text("constraints").notNull().default(""),
    starterCode: jsonb("starter_code").$type<StarterCode>().notNull().default({}),
  },
  (t) => [index("questions_section_idx").on(t.sectionId)],
);

export const testAssignments = pgTable(
  "test_assignments",
  {
    testId: uuid("test_id")
      .notNull()
      .references(() => tests.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedAt: ts("assigned_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.testId, t.studentId] })],
);

export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    testId: uuid("test_id")
      .notNull()
      .references(() => tests.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startedAt: ts("started_at").notNull().defaultNow(),
    deadlineAt: ts("deadline_at").notNull(),
    submittedAt: ts("submitted_at"),
    status: attemptStatusEnum("status").notNull().default("IN_PROGRESS"),
    currentSectionIndex: integer("current_section_index").notNull().default(0),
    tabSwitchCount: integer("tab_switch_count").notNull().default(0),
    fullscreenExitCount: integer("fullscreen_exit_count").notNull().default(0),
    pasteBlockedCount: integer("paste_blocked_count").notNull().default(0),
    /** Server-side integrity signals (multiple tabs, silenced heartbeats, pasted-looking code). */
    serverFlagCount: integer("server_flag_count").notNull().default(0),
    lastHeartbeatAt: ts("last_heartbeat_at"),
    heartbeatFlaggedAt: ts("heartbeat_flagged_at"),
    lastInstanceId: text("last_instance_id"),
    prevInstanceId: text("prev_instance_id"),
    mcqScore: doublePrecision("mcq_score").notNull().default(0),
    dsaScore: doublePrecision("dsa_score").notNull().default(0),
    totalScore: doublePrecision("total_score").notNull().default(0),
    gradingComplete: boolean("grading_complete").notNull().default(false),
  },
  (t) => [uniqueIndex("attempts_test_student_uq").on(t.testId, t.studentId)],
);

export const sectionAttempts = pgTable(
  "section_attempts",
  {
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    startedAt: ts("started_at").notNull(),
    deadlineAt: ts("deadline_at").notNull(),
    endedAt: ts("ended_at"),
  },
  (t) => [primaryKey({ columns: [t.attemptId, t.sectionId] })],
);

export const answers = pgTable(
  "answers",
  {
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    selectedOptionIds: jsonb("selected_option_ids").$type<string[]>().notNull().default([]),
    code: text("code").notNull().default(""),
    language: text("language").$type<Language>().notNull().default("cpp"),
    markedForReview: boolean("marked_for_review").notNull().default(false),
    autoScore: doublePrecision("auto_score"),
    tutorMarks: doublePrecision("tutor_marks"),
    tutorFeedback: text("tutor_feedback").notNull().default(""),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.attemptId, t.questionId] })],
);

export const proctorEvents = pgTable(
  "proctor_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    type: proctorEventEnum("type").notNull(),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [index("proctor_attempt_idx").on(t.attemptId)],
);

/** Fixed-window request counters for rate limiting (key = action + client IP). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: ts("window_start").notNull().defaultNow(),
});

/** Columns that are safe to load for display (never the password hash or reset code). */
export const publicUserColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  createdAt: users.createdAt,
};

export type User = typeof users.$inferSelect;
export type Test = typeof tests.$inferSelect;
export type Section = typeof sections.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type Attempt = typeof attempts.$inferSelect;
export type SectionAttempt = typeof sectionAttempts.$inferSelect;
export type Answer = typeof answers.$inferSelect;
