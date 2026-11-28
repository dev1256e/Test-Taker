import { z } from "zod";

export const uuid = z.string().uuid();

// ---------- accounts ----------

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.string().email("Enter a valid email address").max(254));

export const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long");

export const loginInput = z.object({
  email: emailField,
  password: z.string().min(1, "Enter your password").max(128),
});

export const signupInput = z
  .object({
    name: z.string().trim().min(1, "Enter your name").max(80),
    email: emailField,
    password: passwordField,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords don't match", path: ["confirm"] });

export const resetInput = z
  .object({
    email: emailField,
    code: z.string().trim().min(4, "Enter the reset code from your tutor").max(20),
    password: passwordField,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords don't match", path: ["confirm"] });

export const testInput = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(200),
    description: z.string().max(2000).default(""),
    instructions: z.string().max(20000).default(""),
    testType: z.enum(["MIXED", "MCQ", "DSA"]).default("MIXED"),
    instructionPreset: z.string().max(40).default("standard"),
    instructionPoints: z.array(z.string().max(40)).max(60).default([]),
    durationMinutes: z.coerce.number().int().min(1, "Duration must be at least 1 minute").max(24 * 60),
    windowStart: z.coerce.date(),
    windowEnd: z.coerce.date(),
  })
  .refine((v) => v.windowEnd > v.windowStart, {
    message: "Window end must be after window start",
    path: ["windowEnd"],
  })
  .refine((v) => v.windowEnd.getTime() - v.windowStart.getTime() >= v.durationMinutes * 60_000, {
    message: "The start window must be at least as long as the test duration",
    path: ["windowEnd"],
  });
export type TestInput = z.infer<typeof testInput>;

export const sectionInput = z.object({
  title: z.string().trim().min(1, "Section title is required").max(200),
  durationMinutes: z.coerce.number().int().min(1).max(24 * 60).nullable(),
});

const mcqOption = z.object({ id: z.string().min(1).max(40), text: z.string().max(5000) });

export const mcqInput = z.object({
  type: z.literal("MCQ"),
  prompt: z.string().max(20000),
  marks: z.coerce.number().min(0).max(1000),
  negativeMarks: z.coerce.number().min(0).max(1000),
  multiSelect: z.boolean(),
  options: z.array(mcqOption).max(10),
  correctOptionIds: z.array(z.string()).max(10),
});

export const dsaInput = z.object({
  type: z.literal("DSA"),
  title: z.string().max(300),
  prompt: z.string().max(50000),
  marks: z.coerce.number().min(0).max(1000),
  constraints: z.string().max(10000),
  examples: z
    .array(
      z.object({
        input: z.string().max(5000),
        output: z.string().max(5000),
        explanation: z.string().max(5000).optional(),
      }),
    )
    .max(10),
  starterCode: z.object({
    cpp: z.string().max(20000).optional(),
    java: z.string().max(20000).optional(),
    python: z.string().max(20000).optional(),
  }),
});

export const questionInput = z.discriminatedUnion("type", [mcqInput, dsaInput]);
export type QuestionInput = z.infer<typeof questionInput>;

export const answerInput = z.object({
  selectedOptionIds: z.array(z.string().max(40)).max(10).optional(),
  code: z.string().max(100_000).optional(),
  language: z.enum(["cpp", "java", "python"]).optional(),
  markedForReview: z.boolean().optional(),
});
export type AnswerInput = z.infer<typeof answerInput>;

export const gradeInput = z.object({
  marks: z.coerce.number().min(0),
  feedback: z.string().max(10000).default(""),
});

export function firstError(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Invalid input";
}
