import { Logo } from "@/components/logo";

/** Full-screen "preparing your test" screen while the test loads. */
export default function LoadingAttempt() {
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-cream">
      <div className="relative">
        <Logo size={72} className="rounded-2xl" />
        <span className="absolute -inset-2 animate-ping rounded-3xl border-2 border-brand-600/20" />
      </div>
      <div className="text-center">
        <div className="font-semibold text-stone-900">Preparing your test…</div>
        <div className="mt-1 text-sm text-stone-500">Loading questions and your saved answers</div>
      </div>
      <div className="h-1 w-48 overflow-hidden rounded-full bg-stone-200">
        <div className="h-full w-1/2 animate-[nav-progress_2s_ease-in-out_infinite] rounded-full bg-brand-600" style={{ transformOrigin: "left" }} />
      </div>
    </div>
  );
}
