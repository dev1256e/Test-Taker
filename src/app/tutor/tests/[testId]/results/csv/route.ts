import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tests } from "@/db/schema";
import { getSessionUser } from "@/lib/permissions";
import { loadResultsRows } from "@/lib/results-data";
import { getTestQuestions } from "@/lib/attempt-engine";
import { uuid } from "@/lib/validators";

function csvCell(v: unknown): string {
  const s = v == null ? "" : String(v);
  // Neutralize spreadsheet formula injection and escape quotes.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function GET(_req: Request, { params }: { params: Promise<{ testId: string }> }) {
  const user = await getSessionUser();
  if (user?.role !== "TUTOR") return new Response("Forbidden", { status: 403 });
  const { testId } = await params;
  if (!uuid.safeParse(testId).success) return new Response("Not found", { status: 404 });
  const [test] = await db.select().from(tests).where(eq(tests.id, testId));
  if (!test) return new Response("Not found", { status: 404 });

  const [{ rows }, qs] = await Promise.all([loadResultsRows(testId), getTestQuestions(testId)]);
  const max = qs.reduce((s, q) => s + q.marks, 0);
  const mixed = qs.some((q) => q.type === "MCQ") && qs.some((q) => q.type === "DSA");
  const hasDsa = qs.some((q) => q.type === "DSA");

  // Only include the MCQ/Coding split and grading status when they apply to this test.
  const header = [
    "Name", "Email", "Status", "Started at (UTC)", "Submitted at (UTC)",
    ...(mixed ? ["MCQ score", "Coding score"] : []),
    "Total", "Max marks",
    ...(hasDsa ? ["Grading complete"] : []),
    "Tab switches", "Fullscreen exits", "Blocked pastes", "Integrity flags",
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const { student, attempt } of rows) {
    const done = attempt && attempt.status !== "IN_PROGRESS";
    lines.push(
      [
        student.name ?? "",
        student.email,
        attempt ? attempt.status : "NOT_STARTED",
        attempt?.startedAt.toISOString() ?? "",
        attempt?.submittedAt?.toISOString() ?? "",
        ...(mixed ? [done ? attempt.mcqScore : "", done ? attempt.dsaScore : ""] : []),
        done ? attempt.totalScore : "",
        max,
        ...(hasDsa ? [done ? (attempt.gradingComplete ? "yes" : "no") : ""] : []),
        attempt?.tabSwitchCount ?? "",
        attempt?.fullscreenExitCount ?? "",
        attempt?.pasteBlockedCount ?? "",
        attempt?.serverFlagCount ?? "",
      ]
        .map(csvCell)
        .join(","),
    );
  }
  const filename = `${test.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "results"}-results.csv`;
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
