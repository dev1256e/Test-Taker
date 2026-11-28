import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Card, LinkButton } from "@/components/ui";
import { TestPlayer } from "@/components/test-player/test-player";
import { ExitFullscreen } from "@/components/test-player/exit-fullscreen";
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
    return (
      <div className="mx-auto max-w-lg">
        <ExitFullscreen />
        <Card className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
          <h1 className="mt-4 text-xl font-semibold text-stone-900">Your test has been submitted</h1>
          <p className="mt-2 text-sm text-stone-600">
            {state.status === "AUTO_SUBMITTED"
              ? "Time ran out, so your answers were submitted automatically."
              : "Thanks! Your answers have been saved."}{" "}
            Your tutor will publish the results once grading is done.
          </p>
          <LinkButton href="/student" className="mt-6">Back to my tests</LinkButton>
        </Card>
      </div>
    );
  }

  // Remount the player whenever the section changes so its local state starts fresh.
  return <TestPlayer key={`${state.current.sectionId}`} state={state} />;
}
