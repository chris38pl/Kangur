/**
 * "Otwórz w Kangurze" on getkangur.com opens kangur://lista#l=<list>. The router would drop
 * what follows "#", so +native-intent turns it into the route /lista?d=<list>. While the
 * person signs in, the route waits here: after sign-in the auth layout leads back to it.
 *
 * Plain code (no React Native), so node --test runs it.
 */

const MARK = "#l=";
/** Longer than any packed list of 150 products (shared/list-link.ts). */
const LONGEST = 30_000;
const PAYLOAD = /^[A-Za-z0-9_-]+$/;

/** `/lista?d=…` for a list link, null for any other address. */
export function listLinkRoute(url: string): string | null {
  if (typeof url !== "string" || url.length > LONGEST) return null;
  const at = url.indexOf(MARK);
  if (at < 0) return null;
  const before = url.slice(0, at).replace(/\/+$/, "");
  if (!/(^|[/:])lista$/.test(before)) return null;
  const payload = url.slice(at + MARK.length);
  if (!PAYLOAD.test(payload)) return null;
  return `/lista?d=${payload}`;
}

/** The end of the link again, for the API: "#l=…". */
export function listLinkFromParam(d: unknown): string | null {
  const value = Array.isArray(d) ? d[0] : d;
  if (typeof value !== "string" || !value || value.length > LONGEST) return null;
  return PAYLOAD.test(value) ? `${MARK}${value}` : null;
}

/** Half an hour, like an invitation waiting for sign-in. */
export const PENDING_LIST_LINK_MAX_AGE_MS = 30 * 60 * 1000;

let pending: { path: string; at: number } | null = null;

export function rememberListLinkForSignIn(path: string, now: number = Date.now()): void {
  pending = path.startsWith("/lista?d=") ? { path, at: now } : null;
}

/** Read while rendering: an old one reads as none. */
export function pendingListLinkPath(now: number = Date.now()): string | null {
  if (!pending || now - pending.at > PENDING_LIST_LINK_MAX_AGE_MS) return null;
  return pending.path;
}

export function clearPendingListLink(): void {
  pending = null;
}
