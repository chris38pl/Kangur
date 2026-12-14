/**
 * Nightly cleanup of forgotten lists (owner, 14 XII 2026): a list where every product is
 * "Kupione" or "Nie było" and nothing changed for 24 hours moves to History quietly, with
 * no push. People often forget to finish a trip, and the list hangs in "Otwarte listy".
 * App 1.0.11 finishes trips by itself; this also covers phones still on 1.0.10.
 *
 * Only lists changed after the release are touched ("zostaw je"): the release sets
 * LIST_CLEANUP_SINCE, and without it the cleanup does nothing.
 * Pure: tests run on plain Node.
 */

/** A list must be untouched this long before the cleanup closes it. */
export const LIST_IDLE_MS = 24 * 60 * 60 * 1000;

/** Lists closed per run at most; the rest wait for the next night. */
export const LIST_CLEANUP_BATCH = 200;

export type CleanupWindow = {
  /** Last change at or after this... */
  from: Date;
  /** ...and before this (now minus a day). */
  to: Date;
};

/** LIST_CLEANUP_SINCE as a date, or null when it is missing or not a date. */
export function parseCleanupSince(since: string | undefined): Date | null {
  const raw = since?.trim();
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Which last changes count, or null when the cleanup must not run: no valid start
 * date, or the start is less than a day ago.
 */
export function idleCleanupWindow(input: {
  now: Date;
  since: string | undefined;
  idleMs?: number;
}): CleanupWindow | null {
  const from = parseCleanupSince(input.since);
  if (!from) return null;
  const to = new Date(input.now.getTime() - (input.idleMs ?? LIST_IDLE_MS));
  if (from.getTime() >= to.getTime()) return null;
  return { from, to };
}

/**
 * When the trip ended, for the admin feed and History: the last change on the list,
 * never before the trip started.
 */
export function sessionFinishedAt(startedAt: Date, lastChangeAt: Date): Date {
  return startedAt.getTime() > lastChangeAt.getTime() ? startedAt : lastChangeAt;
}
