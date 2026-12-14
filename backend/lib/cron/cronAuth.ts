import { timingSafeEqual } from "node:crypto";

/**
 * Vercel sends `Authorization: Bearer <CRON_SECRET>` with every scheduled request. Without
 * the secret set, nothing is let in: a scheduled job must never run for anyone on the web.
 * Pure: tests run on plain Node.
 */
export function cronAuthorized(
  authorization: string | null,
  secret: string | undefined,
): boolean {
  const expected = secret?.trim();
  if (!expected || !authorization) return false;
  const given = Buffer.from(authorization);
  const wanted = Buffer.from(`Bearer ${expected}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}
