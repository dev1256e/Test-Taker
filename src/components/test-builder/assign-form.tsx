"use client";

import { useMemo, useState } from "react";
import { setAssignments } from "@/actions/assignments";
import { Alert, Badge, Button, Card, EmptyState, Input } from "@/components/ui";
import { useAction } from "@/components/use-action";

type Student = { id: string; name: string | null; email: string };

export function AssignForm({
  testId,
  students,
  assignedIds,
  startedIds,
}: {
  testId: string;
  students: Student[];
  assignedIds: string[];
  startedIds: string[];
}) {
  const { run, pending, error } = useAction();
  const [selected, setSelected] = useState<Set<string>>(new Set(assignedIds));
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState(false);
  const started = useMemo(() => new Set(startedIds), [startedIds]);

  const filtered = students.filter((s) =>
    `${s.name ?? ""} ${s.email}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const dirty =
    selected.size !== assignedIds.length || assignedIds.some((id) => !selected.has(id));

  function toggle(id: string) {
    if (started.has(id)) return; // can't unassign someone who already started
    setSaved(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (students.length === 0) {
    return (
      <EmptyState>
        No students yet. Ask your students to open this website and click <b>Create an account</b>. They&apos;ll appear here
        automatically.
      </EmptyState>
    );
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 border-b border-stone-100 p-4">
        <Input placeholder="Search by name or email…" value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-xs" />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setSaved(false);
            setSelected((prev) => new Set([...prev, ...filtered.map((s) => s.id)]));
          }}
        >
          Select all{query ? " shown" : ""}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setSaved(false);
            setSelected((prev) => new Set([...prev].filter((id) => started.has(id) || !filtered.some((s) => s.id === id))));
          }}
        >
          Clear{query ? " shown" : ""}
        </Button>
        <div className="flex-1 text-right text-sm text-stone-500">
          {selected.size} of {students.length} selected
        </div>
      </div>
      <ul className="max-h-[480px] divide-y divide-stone-100 overflow-y-auto">
        {filtered.map((s) => (
          <li key={s.id}>
            <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-stone-50">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={selected.has(s.id)}
                disabled={started.has(s.id)}
                onChange={() => toggle(s.id)}
              />
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sage-100 text-xs font-semibold text-sage-800">
                {(s.name ?? s.email)[0]?.toUpperCase()}
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium text-stone-900">{s.name ?? s.email}</div>
                <div className="text-xs text-stone-500">{s.email}</div>
              </div>
              {started.has(s.id) && <Badge color="amber">Started, can&apos;t remove</Badge>}
            </label>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-3 border-t border-stone-100 p-4">
        <Button
          disabled={pending || !dirty}
          onClick={() => run(() => setAssignments(testId, [...selected]), { onSuccess: () => setSaved(true) })}
        >
          {pending ? "Saving…" : "Save assignment"}
        </Button>
        {saved && !dirty && <span className="text-sm text-emerald-700">Saved</span>}
        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Card>
  );
}
