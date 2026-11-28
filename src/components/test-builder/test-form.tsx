"use client";

import { useEffect, useState } from "react";
import { createTest, updateTest } from "@/actions/tests";
import { Alert, Button, Input, Label, Textarea } from "@/components/ui";
import { useAction } from "@/components/use-action";

function toLocalInput(d: string | Date | null | undefined): string {
  if (!d) return "";
  const date = new Date(d);
  const off = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - off).toISOString().slice(0, 16);
}

type Initial = {
  id?: string;
  title: string;
  description: string;
  instructions: string;
  durationMinutes: number;
  windowStart: string | null;
  windowEnd: string | null;
};

export function TestForm({ initial, disabled = false }: { initial?: Initial; disabled?: boolean }) {
  const { run, pending, error } = useAction();
  const [saved, setSaved] = useState(false);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [instructions, setInstructions] = useState(
    initial?.instructions ??
      "- Read each question carefully.\n- The test runs in fullscreen. Leaving the tab or fullscreen is recorded.\n- Copy/paste is disabled.\n- Sections are in order. Once a section ends you can't go back.",
  );
  const [duration, setDuration] = useState(String(initial?.durationMinutes ?? 60));
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  // Datetime inputs are in the browser's local timezone, so fill them after mount.
  useEffect(() => {
    if (initial?.windowStart) {
      setStart(toLocalInput(initial.windowStart));
      setEnd(toLocalInput(initial.windowEnd));
    } else {
      const s = new Date();
      s.setMinutes(0, 0, 0);
      s.setHours(s.getHours() + 1);
      const e = new Date(s.getTime() + 2 * 3600_000);
      setStart(toLocalInput(s));
      setEnd(toLocalInput(e));
    }
  }, [initial?.windowStart, initial?.windowEnd]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    const payload = {
      title,
      description,
      instructions,
      durationMinutes: Number(duration),
      windowStart: start ? new Date(start).toISOString() : "",
      windowEnd: end ? new Date(end).toISOString() : "",
    };
    if (initial?.id) {
      const id = initial.id;
      run(() => updateTest(id, payload), { onSuccess: () => setSaved(true) });
    } else {
      run(() => createTest(payload));
    }
  }

  const [tz, setTz] = useState("");
  useEffect(() => setTz(Intl.DateTimeFormat().resolvedOptions().timeZone), []);

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={disabled || pending} className="space-y-4">
        <div>
          <Label htmlFor="title">Test title</Label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Weekly Test 3: Arrays & Aptitude" required />
        </div>
        <div>
          <Label htmlFor="desc">Short description (optional)</Label>
          <Input id="desc" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <Label htmlFor="dur">Total duration (minutes)</Label>
            <Input id="dur" type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="ws">Window opens</Label>
            <Input id="ws" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="we">Window closes</Label>
            <Input id="we" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} required />
          </div>
        </div>
        <p className="-mt-2 text-xs text-stone-500">
          Students can start any time inside the window and get the full duration, but must finish by the window&apos;s close.
          {tz && <> Times are in your timezone ({tz}).</>}
        </p>
        <div>
          <Label htmlFor="ins">Instructions shown before the test (Markdown)</Label>
          <Textarea id="ins" rows={5} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        </div>
      </fieldset>
      {error && <Alert tone="error">{error}</Alert>}
      {saved && !error && <Alert tone="success">Saved.</Alert>}
      {!disabled && (
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : initial?.id ? "Save details" : "Create test & add questions"}
        </Button>
      )}
    </form>
  );
}
