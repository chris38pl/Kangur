/**
 * Turns a failed push registration into something safe to report: the step
 * that failed, the error code and a short message with no push token, device
 * id or e-mail. Pure (no React Native), so `pnpm test:push-permission` covers it.
 */

/** Where registration stopped. */
export type PushRegisterStage =
  /** Android notification channel. */
  | "channel"
  /** Reading or asking for the system permission. */
  | "permission"
  /** Device token from FCM/APNs, then the Expo push token. */
  | "push_token"
  /** POST /api/v1/me/push-devices. */
  | "server";

export type PushFailure = {
  stage: PushRegisterStage;
  /** Error code, e.g. E_REGISTRATION_FAILED, VALIDATION_ERROR. */
  code: string;
  /** Upper-case reason inside the message, e.g. FIS_AUTH_ERROR. */
  reason: string | null;
  /** HTTP status of the server step. */
  status: number | null;
  /** Scrubbed, at most MESSAGE_MAX characters. */
  message: string;
  /** No network: retried on the next return to the app, not reported. */
  transient: boolean;
};

const MESSAGE_MAX = 300;

const NETWORK_CODES = new Set([
  "NETWORK_ERROR",
  "ERR_NOTIFICATIONS_NETWORK_ERROR",
]);

/** fetch without a connection, e.g. while Clerk refreshes the session token. */
const NETWORK_MESSAGE = /network request failed/i;

/** Error codes like ERR_NOTIFICATIONS_NO_EXPERIENCE_ID are long but safe. */
const UPPER_SNAKE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/;

/**
 * Removes push tokens, e-mails and long opaque ids (FCM/APNs tokens, UUIDs,
 * JWT parts), keeping error codes.
 */
export function scrubPushText(text: string): string {
  return text
    .replace(/Expo(?:nent)?PushToken\[[^\]]*\]/g, "[push token]")
    .replace(/[^\s@"'<>()[\]]+@[^\s@"'<>()[\]]+\.[A-Za-z]{2,}/g, "[e-mail]")
    .replace(/[A-Za-z0-9_\-:]{32,}/g, (run) =>
      UPPER_SNAKE.test(run) ? run : "[id]",
    );
}

function shorten(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= MESSAGE_MAX) return flat;
  return `${flat.slice(0, MESSAGE_MAX - 1)}…`;
}

function readString(value: unknown, key: string): string | null {
  if (!value || typeof value !== "object") return null;
  const field = (value as Record<string, unknown>)[key];
  return typeof field === "string" && field.trim() ? field.trim() : null;
}

function readNumber(value: unknown, key: string): number | null {
  if (!value || typeof value !== "object") return null;
  const field = (value as Record<string, unknown>)[key];
  return typeof field === "number" && Number.isFinite(field) ? field : null;
}

/** The last UPPER_SNAKE word in the message, e.g. "...IOException: FIS_AUTH_ERROR". */
function reasonFrom(message: string, code: string): string | null {
  const words = message.match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g) ?? [];
  const reasons = words.filter((word) => word !== code);
  return reasons.length > 0 ? reasons[reasons.length - 1]! : null;
}

export function describePushFailure(
  stage: PushRegisterStage,
  error: unknown,
): PushFailure {
  const rawMessage =
    readString(error, "message") ?? (typeof error === "string" ? error : "");
  const message = shorten(scrubPushText(rawMessage)) || "no message";
  const code = scrubPushText(
    readString(error, "code") ?? readString(error, "name") ?? "unknown",
  );
  return {
    stage,
    code,
    reason: reasonFrom(message, code),
    status: readNumber(error, "status"),
    message,
    transient: NETWORK_CODES.has(code) || NETWORK_MESSAGE.test(rawMessage),
  };
}
