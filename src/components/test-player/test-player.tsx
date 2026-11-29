"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, CheckCircle2, ChevronLeft, ChevronRight, Clock, Loader2, Lock, PanelLeftClose, PanelLeftOpen, TriangleAlert } from "lucide-react";
import { advanceAttempt, finishSection, saveAnswer } from "@/actions/attempts";
import { CodeEditor } from "@/components/code-editor";
import { Markdown } from "@/components/markdown";
import { Countdown } from "@/components/local-time";
import { Button } from "@/components/ui";
import type { PlayerState, StudentAnswer, StudentQuestion } from "@/lib/player-state";
import { DEFAULT_STARTER, LANGUAGES, cn } from "@/lib/utils";
import { McqOptions, MarksBadge, ProblemStatement } from "./question-views";
import { Modal } from "./modal";
import { ProctorGuard } from "./proctor-guard";
import { useIntegrity } from "./use-integrity";

/**
 * On iPads/phones the on-screen keyboard covers the bottom of a fixed full-screen layout.
 * Size the test screen to the part that's actually visible so the editor stays above the keyboard.
 */
function useVisibleViewport(): React.CSSProperties | undefined {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      // Only for the keyboard, not while the student is pinch-zoomed.
      const covered = Math.abs(vv.scale - 1) < 0.01 && window.innerHeight - vv.height > 1;
      setBox(covered ? { top: vv.offsetTop, height: vv.height } : null);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return box ? { top: box.top, height: box.height, bottom: "auto" } : undefined;
}

type Lang = "cpp" | "java" | "python";
type SaveState = "idle" | "saving" | "saved" | "error";

const emptyAnswer = (): StudentAnswer => ({ selectedOptionIds: [], code: "", language: "cpp", markedForReview: false });

function starterFor(q: StudentQuestion, lang: Lang) {
  return q.starterCode[lang]?.trim() ? q.starterCode[lang]! : DEFAULT_STARTER[lang];
}

function isAnswered(q: StudentQuestion, a: StudentAnswer | undefined) {
  if (!a) return false;
  if (q.type === "MCQ") return a.selectedOptionIds.length > 0;
  const code = a.code.trim();
  return code.length > 0 && code !== starterFor(q, a.language).trim();
}

export function TestPlayer({ state, onState }: { state: PlayerState; onState: (next: PlayerState) => void }) {
  const router = useRouter();
  const current = state.current!;
  const questions = current.questions;
  const sectionIdx = state.currentSectionIndex;
  const isLastSection = sectionIdx === state.sections.length - 1;
  const singleSection = state.sections.length === 1;
  const singleQuestion = questions.length === 1;
  const allCoding = questions.every((x) => x.type === "DSA");
  // Coding-only sections start with the sidebar collapsed so the editor gets the full width.
  const [sidebarOpen, setSidebarOpen] = useState(!allCoding);
  const showSidebar = !singleQuestion || !singleSection;

  const [offset, setOffset] = useState(0);
  useEffect(() => setOffset(Date.parse(state.serverNow) - Date.now()), [state.serverNow]);

  const [answers, setAnswers] = useState<Record<string, StudentAnswer>>(() => {
    const init: Record<string, StudentAnswer> = {};
    for (const q of questions) init[q.id] = state.answers[q.id] ?? emptyAnswer();
    return init;
  });
  const [active, setActive] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [ended, setEnded] = useState<null | "section" | "test">(null);

  // ----- autosave queue -----
  const pending = useRef<Map<string, Partial<StudentAnswer>>>(new Map());
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const inflight = useRef<Promise<unknown>>(Promise.resolve());
  const stopped = useRef(false);

  /** True if the server's state has moved past this section (or finished). */
  const moved = useCallback(
    (s: PlayerState | null | undefined): s is PlayerState =>
      !!s && (s.status !== "IN_PROGRESS" || s.currentSectionIndex !== sectionIdx),
    [sectionIdx],
  );

  // One round trip: the server advances the attempt and returns the next section directly.
  const handleEnded = useCallback(
    async (kind: "section" | "test") => {
      if (stopped.current) return;
      stopped.current = true;
      setEnded(kind);
      const res = await advanceAttempt(state.attemptId).catch(() => null);
      if (res?.ok && moved(res.state)) onState(res.state);
      // otherwise the retry effect below keeps trying (e.g. device clock slightly ahead)
    },
    [state.attemptId, moved, onState],
  );

  // Heartbeat + proctoring events. If the server says the section/test moved on, follow it.
  const reportEvent = useIntegrity(state.attemptId, (status, index) => {
    if (status !== "IN_PROGRESS") void handleEnded("test");
    else if (index !== sectionIdx) void handleEnded("section");
  });

  const sendOne = useCallback(
    (qid: string) => {
      const payload = pending.current.get(qid);
      if (!payload) return inflight.current;
      pending.current.delete(qid);
      setSaveState("saving");
      inflight.current = inflight.current
        .then(() => saveAnswer(state.attemptId, qid, payload))
        .then((res) => {
          if (res.ok) {
            setSaveState(pending.current.size ? "saving" : "saved");
          } else if (res.code === "SECTION_ENDED" || res.code === "FINISHED") {
            void handleEnded(res.code === "FINISHED" ? "test" : "section");
          } else {
            setSaveState("error");
          }
        })
        .catch(() => {
          // network problem: put it back and retry shortly
          pending.current.set(qid, { ...payload, ...(pending.current.get(qid) ?? {}) });
          setSaveState("error");
          const t = setTimeout(() => sendOne(qid), 3000);
          timers.current.set(qid, t);
        });
      return inflight.current;
    },
    [state.attemptId, handleEnded],
  );

  const queue = useCallback(
    (qid: string, patch: Partial<StudentAnswer>, delay: number) => {
      if (stopped.current) return;
      pending.current.set(qid, { ...(pending.current.get(qid) ?? {}), ...patch });
      const t = timers.current.get(qid);
      if (t) clearTimeout(t);
      if (delay <= 0) sendOne(qid);
      else timers.current.set(qid, setTimeout(() => sendOne(qid), delay));
    },
    [sendOne],
  );

  const flushAll = useCallback(async () => {
    for (const [qid, t] of timers.current) {
      clearTimeout(t);
      timers.current.delete(qid);
    }
    for (const qid of Array.from(pending.current.keys())) sendOne(qid);
    await inflight.current.catch(() => {});
  }, [sendOne]);

  // If the server hadn't reached the deadline yet (small clock skew) or the network blipped,
  // keep asking until the section actually changes (this component remounts when it does).
  useEffect(() => {
    if (!ended) return;
    let tries = 0;
    const id = setInterval(async () => {
      tries++;
      const res = await advanceAttempt(state.attemptId).catch(() => null);
      if (res?.ok && moved(res.state)) onState(res.state);
      else if (tries % 5 === 0) router.refresh(); // last-resort full reload of the page data
    }, 1500);
    return () => clearInterval(id);
  }, [ended, router, state.attemptId, moved, onState]);

  // Save before the page is hidden/closed.
  useEffect(() => {
    const onHide = () => void flushAll();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flushAll]);

  const update = (q: StudentQuestion, patch: Partial<StudentAnswer>, delay: number) => {
    setAnswers((prev) => ({ ...prev, [q.id]: { ...prev[q.id], ...patch } }));
    queue(q.id, patch, delay);
  };

  const goTo = (i: number) => {
    void flushAll();
    setActive(Math.max(0, Math.min(questions.length - 1, i)));
  };

  // ----- timers -----
  const sectionDeadline = current.deadlineAt;
  const sectionTimed = state.sections[sectionIdx]?.durationMinutes != null;
  const onSectionTimeUp = useCallback(async () => {
    await flushAll();
    void handleEnded(sectionDeadline === state.attemptDeadline ? "test" : "section");
  }, [flushAll, handleEnded, sectionDeadline, state.attemptDeadline]);

  async function doFinish() {
    setFinishing(true);
    stopped.current = false;
    await flushAll();
    stopped.current = true;
    const res = await finishSection(state.attemptId, sectionIdx).catch(() => null);
    if (!res || !res.ok) {
      stopped.current = false;
      setFinishing(false);
      setConfirmFinish(false);
      setSaveState("error");
      return;
    }
    setEnded(isLastSection ? "test" : "section");
    if (moved(res.state)) onState(res.state);
  }

  const unanswered = questions.filter((q) => !isAnswered(q, answers[q.id])).length;
  const reviewCount = questions.filter((q) => answers[q.id]?.markedForReview).length;
  const q = questions[active];
  const a = q ? answers[q.id] : undefined;

  const pasteRef = useRef<(() => void) | null>(null);
  const viewport = useVisibleViewport();

  return (
    <ProctorGuard onEvent={reportEvent} onPasteBlockedRef={pasteRef}>
      <div className="fixed inset-0 z-40 flex flex-col bg-stone-100" style={viewport}>
        {/* Header: one row on tablet/laptop, two rows on phones */}
        <header className="shrink-0 border-b border-stone-200 bg-white px-3 py-2 sm:px-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-stone-900">{state.testTitle}</div>
              <div className="truncate text-xs text-stone-500">
                {singleSection
                  ? `${questions.length} question${questions.length === 1 ? "" : "s"}`
                  : `Section ${sectionIdx + 1} of ${state.sections.length} · ${current.title}`}
              </div>
            </div>
            <Button
              variant={isLastSection ? "danger" : "primary"}
              size="sm"
              className="sm:order-last sm:h-10 sm:px-4"
              onClick={() => setConfirmFinish(true)}
              disabled={!!ended}
            >
              {isLastSection ? "Submit test" : "Finish section"}
            </Button>
            <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
              <SaveIndicator state={saveState} />
              <div className="ml-auto flex items-center gap-2 sm:ml-0 sm:gap-3">
                <TimerPill label={sectionTimed ? "Section" : "Time left"} to={sectionDeadline} offset={offset} onDone={onSectionTimeUp} />
                {sectionTimed && sectionDeadline !== state.attemptDeadline && (
                  <TimerPill label="Test" to={state.attemptDeadline} offset={offset} subtle />
                )}
              </div>
            </div>
          </div>
          {/* Question strip for phones (the sidebar is hidden there) */}
          <div className={cn("-mx-3 mt-1 flex gap-1.5 overflow-x-auto px-3 py-1.5 md:hidden", singleQuestion && "hidden")}>
            {questions.map((qq, i) => {
              const ans = answers[qq.id];
              return (
                <button
                  key={qq.id}
                  onClick={() => goTo(i)}
                  aria-label={`Question ${i + 1}`}
                  className={cn(
                    "relative h-8 min-w-8 shrink-0 rounded-md border px-2 text-sm font-medium",
                    i === active && "ring-2 ring-brand-500 ring-offset-1",
                    isAnswered(qq, ans) ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-300 bg-white text-stone-700",
                  )}
                >
                  {i + 1}
                  {ans?.markedForReview && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-sand-500" />}
                </button>
              );
            })}
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          {/* Sidebar (collapsible; hidden entirely for a single-question test) */}
          {showSidebar && !sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="hidden w-10 shrink-0 flex-col items-center gap-2 border-r border-stone-200 bg-white pt-3 text-stone-400 hover:text-stone-700 md:flex"
              aria-label="Show question list"
              title="Show question list"
            >
              <PanelLeftOpen className="h-5 w-5" />
              <span className="text-xs font-semibold [writing-mode:vertical-rl]">Questions</span>
            </button>
          )}
          <aside className={cn("hidden w-60 shrink-0 flex-col gap-5 overflow-y-auto border-r border-stone-200 bg-white p-4", showSidebar && sidebarOpen && "md:flex")}>
            <button
              onClick={() => setSidebarOpen(false)}
              className="-mb-2 flex items-center gap-1.5 self-end rounded-md px-1.5 py-1 text-xs text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              aria-label="Hide question list"
            >
              <PanelLeftClose className="h-4 w-4" /> Hide
            </button>
            <div className={cn(singleSection && "hidden")}>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Sections</div>
              <ol className="space-y-1">
                {state.sections.map((s, i) => (
                  <li
                    key={i}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
                      s.state === "current" && "bg-brand-50 font-medium text-brand-800",
                      s.state === "done" && "text-stone-400",
                      s.state === "upcoming" && "text-stone-600",
                    )}
                  >
                    {s.state === "done" ? <Lock className="h-3.5 w-3.5" /> : <span className="w-3.5 text-center text-xs">{i + 1}</span>}
                    <span className="flex-1 truncate">{s.title}</span>
                    {s.durationMinutes != null && <span className="text-xs text-stone-400">{s.durationMinutes}m</span>}
                  </li>
                ))}
              </ol>
            </div>
            <div className={cn(singleQuestion && "hidden")}>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Questions</div>
              <div className="grid grid-cols-5 gap-1.5">
                {questions.map((qq, i) => {
                  const ans = answers[qq.id];
                  const done = isAnswered(qq, ans);
                  return (
                    <button
                      key={qq.id}
                      onClick={() => goTo(i)}
                      className={cn(
                        "relative h-9 rounded-md border text-sm font-medium",
                        i === active && "ring-2 ring-brand-500 ring-offset-1",
                        done ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-300 bg-white text-stone-700",
                      )}
                    >
                      {i + 1}
                      {ans?.markedForReview && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-sand-500" />}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 space-y-1 text-xs text-stone-500">
                <div className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-emerald-500" /> Answered</div>
                <div className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-stone-300 bg-white" /> Not answered</div>
                <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-sand-500" /> Marked for review</div>
              </div>
            </div>
          </aside>

          {/* Main */}
          <main className="flex min-w-0 flex-1 flex-col">
            {!q ? (
              <div className="m-auto text-stone-500">This section has no questions.</div>
            ) : q.type === "MCQ" ? (
              <div className="flex-1 overflow-y-auto p-3 sm:p-6">
                <div className="mx-auto max-w-3xl rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="text-sm font-semibold text-stone-500">Question {active + 1} of {questions.length}</div>
                    <MarksBadge marks={q.marks} negativeMarks={q.negativeMarks} />
                  </div>
                  <Markdown className="mb-6">{q.prompt}</Markdown>
                  <McqOptions
                    name={q.id}
                    options={q.options}
                    multiSelect={q.multiSelect}
                    selected={a!.selectedOptionIds}
                    onToggle={(id) => {
                      const cur = a!.selectedOptionIds;
                      const next = q.multiSelect ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : [id];
                      update(q, { selectedOptionIds: next }, 0);
                    }}
                  />
                  {a!.selectedOptionIds.length > 0 && (
                    <button className="mt-3 text-xs text-stone-500 hover:text-stone-800 hover:underline" onClick={() => update(q, { selectedOptionIds: [] }, 0)}>
                      Clear selection
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <DsaPane key={q.id} q={q} index={active} answer={a!} onChange={(patch) => update(q, patch, 1200)} pasteRef={pasteRef} />
            )}

            {/* Footer nav */}
            {q && !singleQuestion && (
              <footer className="flex h-14 shrink-0 items-center justify-between gap-2 border-t border-stone-200 bg-white px-3 sm:gap-3 sm:px-4">
                <Button variant="outline" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Previous question">
                  <ChevronLeft className="h-4 w-4" /> <span className="hidden sm:inline">Previous</span>
                </Button>
                <Button
                  variant={a?.markedForReview ? "secondary" : "ghost"}
                  onClick={() => update(q, { markedForReview: !a?.markedForReview }, 0)}
                  className={cn("min-w-0", a?.markedForReview && "text-sand-700")}
                >
                  <Bookmark className="h-4 w-4" />
                  <span className="truncate">{a?.markedForReview ? "Marked" : "Mark for review"}</span>
                </Button>
                <Button variant="outline" onClick={() => goTo(active + 1)} disabled={active === questions.length - 1} aria-label="Next question">
                  <span className="hidden sm:inline">Next</span> <ChevronRight className="h-4 w-4" />
                </Button>
              </footer>
            )}
          </main>
        </div>
      </div>

      <Modal
        open={confirmFinish && !ended}
        title={isLastSection ? "Submit the test?" : `Finish "${current.title}"?`}
        confirmLabel={isLastSection ? "Submit test" : "Finish section"}
        tone={isLastSection ? "danger" : "primary"}
        pending={finishing}
        onConfirm={doFinish}
        onCancel={() => setConfirmFinish(false)}
      >
        <p>
          {unanswered > 0 ? (
            <><strong>{unanswered}</strong> question{unanswered === 1 ? " is" : "s are"} not answered. </>
          ) : (
            <>All questions are answered. </>
          )}
          {reviewCount > 0 && <>{reviewCount} marked for review. </>}
        </p>
        <p className="mt-2">
          {isLastSection
            ? "After submitting you can't change any answers."
            : "You can't come back to this section after you finish it. The next section starts right away."}
        </p>
      </Modal>

      {ended && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-stone-900/60">
          <div className="flex items-center gap-3 rounded-xl bg-white px-6 py-4 shadow-xl">
            <Loader2 className="h-5 w-5 animate-spin text-brand-600" />
            <span className="text-sm font-medium text-stone-800">
              {ended === "test" ? "Submitting your test…" : "Section finished. Loading the next section…"}
            </span>
          </div>
        </div>
      )}
    </ProctorGuard>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  return (
    <div
      className={cn(
        "hidden items-center gap-1.5 text-xs sm:flex",
        state === "saving" && "text-stone-500",
        state === "saved" && "text-emerald-600",
        state === "error" && "text-rose-600",
      )}
    >
      {state === "saving" && <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving…</>}
      {state === "saved" && <><CheckCircle2 className="h-3.5 w-3.5" /> Saved</>}
      {state === "error" && <><TriangleAlert className="h-3.5 w-3.5" /> Not saved, retrying…</>}
    </div>
  );
}

function TimerPill({
  label,
  to,
  offset,
  onDone,
  subtle,
}: {
  label: string;
  to: string;
  offset: number;
  onDone?: () => void;
  subtle?: boolean;
}) {
  const [low, setLow] = useState(false);
  useEffect(() => {
    const check = () => setLow(Date.parse(to) - (Date.now() + offset) < 5 * 60_000);
    check();
    const id = setInterval(check, 5000);
    return () => clearInterval(id);
  }, [to, offset]);
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-sm tabular-nums",
        subtle ? "bg-stone-100 text-stone-600" : low ? "bg-rose-100 text-rose-700" : "bg-brand-50 text-brand-800",
      )}
    >
      <Clock className="h-4 w-4" />
      <span className="font-sans text-xs">{label}</span>
      <Countdown to={to} serverOffsetMs={offset} onDone={onDone} />
    </div>
  );
}

function DsaPane({
  q,
  index,
  answer,
  onChange,
  pasteRef,
}: {
  q: StudentQuestion;
  index: number;
  answer: StudentAnswer;
  onChange: (patch: Partial<StudentAnswer>) => void;
  pasteRef: React.MutableRefObject<(() => void) | null>;
}) {
  const lang = answer.language;
  const code = answer.code || starterFor(q, lang);
  const [pendingLang, setPendingLang] = useState<Lang | null>(null);
  const [tab, setTab] = useState<"problem" | "code">("problem");

  const modified = useMemo(() => {
    const c = answer.code.trim();
    return c.length > 0 && c !== starterFor(q, lang).trim();
  }, [answer.code, q, lang]);

  function switchLang(next: Lang) {
    if (next === lang) return;
    if (modified) setPendingLang(next);
    else onChange({ language: next, code: "" });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      {/* Phones/tablets: switch between problem and code; laptops: side by side */}
      <div className="flex shrink-0 border-b border-stone-200 bg-white lg:hidden">
        {(["problem", "code"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 border-b-2 py-2 text-sm font-medium",
              tab === t ? "border-brand-600 text-brand-700" : "border-transparent text-stone-500",
            )}
          >
            {t === "problem" ? "Problem" : "Code"}
          </button>
        ))}
      </div>
      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto bg-white p-4 sm:p-6 lg:block lg:w-[45%] lg:flex-none lg:border-r lg:border-stone-200",
          tab === "problem" ? "block" : "hidden",
        )}
      >
        <ProblemStatement
          index={index}
          title={q.title}
          prompt={q.prompt}
          examples={q.examples}
          constraints={q.constraints}
          marks={q.marks}
        />
      </div>
      <div className={cn("min-h-0 min-w-0 flex-1 flex-col bg-[#1e1e1e] lg:flex", tab === "code" ? "flex" : "hidden")}>
        <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-black/40 bg-[#252526] px-3">
          <select
            value={lang}
            onChange={(e) => switchLang(e.target.value as Lang)}
            className="rounded bg-[#3c3c3c] px-2 py-1 text-xs text-stone-100 outline-none"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <span className="truncate text-xs text-stone-400">Code is not run. Your tutor will review it.</span>
        </div>
        <div className="min-h-0 flex-1">
          <CodeEditor
            value={code}
            language={lang}
            blockPaste
            onPasteBlocked={() => pasteRef.current?.()}
            onChange={(v) => onChange({ code: v, language: lang })}
          />
        </div>
      </div>
      <Modal
        open={pendingLang !== null}
        title="Switch language?"
        confirmLabel="Switch & reset code"
        tone="danger"
        onConfirm={() => {
          if (pendingLang) onChange({ language: pendingLang, code: "" });
          setPendingLang(null);
        }}
        onCancel={() => setPendingLang(null)}
      >
        Switching to {LANGUAGES.find((l) => l.id === pendingLang)?.label} will replace your current code with the starter template.
      </Modal>
    </div>
  );
}
