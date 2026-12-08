/**
 * "Ostatnio w aplikacji" in the admin panel: how often it is written and which system sent
 * the request. Pure: no Prisma, so tests run on plain Node. The write is in lastSeen.ts.
 */

/** A person's last-seen time is written at most this often. */
export const LAST_SEEN_INTERVAL_MS = 2 * 60 * 1000;

export type ClientPlatform = "ios" | "android" | "web" | "other";

/**
 * The app sets no User-Agent of its own, so the system default tells the phone. iOS
 * (NSURLSession, under both fetch and expo/fetch) sends "<app>/<build> CFNetwork/<v>
 * Darwin/<v>", Android (OkHttp) sends "okhttp/<v>". A browser is web, even on a phone.
 * Null when the header is missing.
 */
export function platformFromUserAgent(
  userAgent: string | null | undefined,
): ClientPlatform | null {
  const value = userAgent?.trim().toLowerCase();
  if (!value) return null;
  if (value.includes("cfnetwork/") || value.includes("darwin/")) return "ios";
  if (value.includes("okhttp/") || value.startsWith("dalvik/")) return "android";
  if (value.startsWith("mozilla/")) return "web";
  return "other";
}

/** True when the time already on the user is recent enough that this request writes nothing. */
export function isLastSeenFresh(
  lastSeenAt: Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!lastSeenAt) return false;
  return now.getTime() - lastSeenAt.getTime() < LAST_SEEN_INTERVAL_MS;
}
