/**
 * Server-side heuristic: does a code save look like a paste?
 *
 * The editor autosaves after every ~1.2 s pause in typing, so the text added in one save was
 * typed in one continuous burst. Nobody types code for more than about a minute without a
 * 1.2 s pause, so idle "thinking" time before the burst is capped at 60 s. Otherwise a
 * student could wait a few minutes and then drop in a big block unnoticed.
 */
export const LARGE_INSERT_MIN_CHARS = 200;
export const LARGE_INSERT_MAX_CHARS_PER_SEC = 6; // ≈ 70 wpm of sustained code typing
export const MAX_BURST_SECONDS = 60;

export function looksPasted(addedChars: number, secondsSinceLastSave: number): boolean {
  if (addedChars < LARGE_INSERT_MIN_CHARS) return false;
  const burst = Math.min(Math.max(secondsSinceLastSave, 1), MAX_BURST_SECONDS);
  return addedChars / burst > LARGE_INSERT_MAX_CHARS_PER_SEC;
}
