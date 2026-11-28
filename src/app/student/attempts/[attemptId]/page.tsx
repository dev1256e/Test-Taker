import { notFound } from "next/navigation";
import { TestRunner } from "@/components/test-player/test-runner";
import { SubmittedView } from "@/components/test-player/submitted-view";
import { requireStudent } from "@/lib/permissions";
import { getPlayerState } from "@/lib/player-state";
import { uuid } from "@/lib/validators";

export const dynamic = "force-dynamic";

export default async function AttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const user = await requireStudent();
  const { attemptId } = await params;
  if (!uuid.safeParse(attemptId).success) notFound();
  const state = await getPlayerState(attemptId, user.id);
  if (!state) notFound();

  if (state.status !== "IN_PROGRESS" || !state.current) {
    return <SubmittedView auto={state.status === "AUTO_SUBMITTED"} />;
  }
  return <TestRunner initial={state} />;
}
