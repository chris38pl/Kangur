/**
 * Admin panel: when a page reads the database again by itself. Pure: no browser and no
 * database, tests in refreshRules.test.ts.
 *
 * Every page with "Stan na …" has an "Odśwież" button. By itself a page asks again once an
 * hour, and only while its tab is in sight: an open tab neither calls Vercel every few
 * seconds nor keeps the Neon database awake (the Free plan has 100 compute hours a month).
 */

/** A page asks the server again by itself at most this often. */
export const AUTO_REFRESH_MS = 60 * 60 * 1000;

/**
 * Milliseconds until the next automatic refresh. `since` is when this tab got its data or
 * last tried, by the browser's own clock: a phone clock that is hours off cannot make it ask
 * again and again. Never longer than an hour, even after the clock was turned back.
 */
export function refreshDelay(since: number, now: number): number {
  return Math.min(AUTO_REFRESH_MS, Math.max(0, since + AUTO_REFRESH_MS - now));
}

/** The button, and what it says while the page loads. */
export const REFRESH_LABEL = { idle: "Odśwież", busy: "Odświeżam…" } as const;
