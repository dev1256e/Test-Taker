"use client";

import * as React from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { addDays, format, isSameDay, setHours, setMinutes, startOfDay } from "date-fns";
import { CalendarDays, Clock } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./overlays";
import { cn } from "@/lib/utils";

const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

// Brand colours and compact sizing for the calendar (inline so the library's own stylesheet can't override them).
const CALENDAR_VARS = {
  "--rdp-accent-color": "var(--color-brand-600)",
  "--rdp-accent-background-color": "var(--color-brand-50)",
  "--rdp-day-height": "34px",
  "--rdp-day-width": "36px",
  "--rdp-day_button-height": "32px",
  "--rdp-day_button-width": "32px",
  "--rdp-day_button-border-radius": "0.6rem",
  "--rdp-selected-border": "2px solid var(--color-brand-600)",
  "--rdp-today-color": "var(--color-sand-600)",
  "--rdp-nav-height": "2rem",
  "--rdp-weekday-padding": "0.25rem 0",
  fontSize: "0.85rem",
} as React.CSSProperties;

function use12h(): boolean {
  const [h12, setH12] = React.useState(true);
  React.useEffect(() => {
    try {
      setH12(new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12 ?? true);
    } catch {
      /* default */
    }
  }, []);
  return h12;
}

function roundUp5(d: Date) {
  const m = Math.ceil(d.getMinutes() / 5) * 5;
  const r = new Date(d);
  r.setSeconds(0, 0);
  r.setMinutes(m);
  return r;
}

/**
 * Calendar + time picker in the viewer's own timezone.
 * `value` is a Date (or null); `onChange` gets a new Date.
 */
export function DateTimePicker({
  value,
  onChange,
  disabled,
  minDate,
  id,
  placeholder = "Pick date & time",
}: {
  value: Date | null;
  onChange: (d: Date) => void;
  disabled?: boolean;
  minDate?: Date;
  id?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const h12 = use12h();
  React.useEffect(() => setMounted(true), []);

  const current = value ?? roundUp5(new Date());
  const hour = current.getHours();
  const minute = current.getMinutes();

  const setTime = (h: number, m: number) => onChange(setMinutes(setHours(current, h), m));
  const hours = h12 ? Array.from({ length: 12 }, (_, i) => (i === 0 ? 12 : i)) : Array.from({ length: 24 }, (_, i) => i);
  const isPm = hour >= 12;
  const displayHour = h12 ? (hour % 12 === 0 ? 12 : hour % 12) : hour;
  const to24 = (h: number, pm: boolean) => (h12 ? (h % 12) + (pm ? 12 : 0) : h);

  const label = mounted && value ? format(value, h12 ? "EEE, d MMM yyyy · h:mm a" : "EEE, d MMM yyyy · HH:mm") : placeholder;

  const quick = [
    { label: "In 1 hour", date: roundUp5(new Date(Date.now() + 3600_000)) },
    { label: "Tomorrow 9 AM", date: setMinutes(setHours(addDays(startOfDay(new Date()), 1), 9), 0) },
    { label: "Tomorrow 6 PM", date: setMinutes(setHours(addDays(startOfDay(new Date()), 1), 18), 0) },
  ];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        <button
          id={id}
          type="button"
          className={cn(
            "inline-flex h-10 w-full items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 text-left text-sm shadow-xs transition-colors hover:border-stone-300 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:cursor-not-allowed disabled:bg-stone-50",
            value ? "text-stone-900" : "text-stone-400",
          )}
        >
          <CalendarDays className="h-4 w-4 shrink-0 text-stone-400" />
          <span className="truncate">{label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="max-h-[var(--radix-popover-content-available-height)] w-auto overflow-auto p-0"
        collisionPadding={12}
      >
        <div className="flex flex-col sm:flex-row">
          <div className="p-3">
            <DayPicker
              mode="single"
              selected={value ?? undefined}
              defaultMonth={value ?? undefined}
              onSelect={(d) => {
                if (!d) return;
                const next = setMinutes(setHours(d, hour), minute);
                onChange(next);
              }}
              disabled={minDate ? { before: startOfDay(minDate) } : undefined}
              weekStartsOn={1}
              showOutsideDays
              style={CALENDAR_VARS}
            />
          </div>
          <div className="flex flex-col border-t border-stone-100 sm:border-l sm:border-t-0">
            <div className="flex items-center gap-1.5 px-3 pt-3 text-xs font-semibold uppercase tracking-wide text-stone-500">
              <Clock className="h-3.5 w-3.5" /> Time
            </div>
            <div className="flex h-60 gap-1 p-2">
              <TimeColumn
                items={hours}
                isActive={(h) => h === displayHour}
                render={(h) => (h12 ? String(h) : String(h).padStart(2, "0"))}
                onPick={(h) => setTime(to24(h, isPm), minute)}
              />
              <TimeColumn
                items={MINUTES}
                isActive={(m) => m === minute}
                render={(m) => String(m).padStart(2, "0")}
                onPick={(m) => setTime(hour, m)}
              />
              {h12 && (
                <div className="flex flex-col gap-1">
                  {(["AM", "PM"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setTime(to24(displayHour, p === "PM"), minute)}
                      className={cn(
                        "h-8 w-12 rounded-md text-sm",
                        (p === "PM") === isPm ? "bg-brand-600 font-semibold text-white" : "text-stone-600 hover:bg-stone-100",
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 border-t border-stone-100 p-2">
          {quick.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => onChange(q.date)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium",
                value && isSameDay(value, q.date) && value.getHours() === q.date.getHours() && value.getMinutes() === q.date.getMinutes()
                  ? "bg-brand-50 text-brand-700"
                  : "text-stone-600 hover:bg-stone-100",
              )}
            >
              {q.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="ml-auto rounded-md bg-brand-600 px-3 py-1 text-xs font-semibold text-white hover:bg-brand-700"
          >
            Done
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function TimeColumn<T extends number>({
  items,
  isActive,
  render,
  onPick,
}: {
  items: T[];
  isActive: (v: T) => boolean;
  render: (v: T) => string;
  onPick: (v: T) => void;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = ref.current?.querySelector("[data-active=true]") as HTMLElement | null;
    el?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div ref={ref} className="flex w-12 flex-col gap-1 overflow-y-auto pr-0.5">
      {items.map((v) => (
        <button
          key={v}
          type="button"
          data-active={isActive(v)}
          onClick={() => onPick(v)}
          className={cn(
            "h-8 shrink-0 rounded-md text-sm tabular-nums",
            isActive(v) ? "bg-brand-600 font-semibold text-white" : "text-stone-700 hover:bg-stone-100",
          )}
        >
          {render(v)}
        </button>
      ))}
    </div>
  );
}
