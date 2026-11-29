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
  /**
   * The request never got an answer ("Network request failed"): usually no
   * connection, retried on the next return to the app (push-report.ts).
   * A missing API address has the code NETWORK_ERROR too, but is not this.
   */
  transient: boolean;
};

const MESSAGE_MAX = 300;

/** React Native's fetch message for any request that got no answer. */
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

/** No answer this many times in one run is no longer "just offline". */
export const REPEATED_NETWORK_FAILURES = 3;

export type PushFailureAction = "event" | "breadcrumb" | "skip";

/**
 * What reaches Sentry: each kind of failure once per app run. No network
 * leaves breadcrumbs, and an event only on the third time in a run (a phone
 * that can never reach Expo or the API must not stay silent).
 */
export function createPushFailureGate(): (failure: PushFailure) => PushFailureAction {
  const reported = new Set<string>();
  const offline = new Map<PushRegisterStage, number>();
  return (failure) => {
    if (failure.transient) {
      const seen = (offline.get(failure.stage) ?? 0) + 1;
      offline.set(failure.stage, seen);
      if (seen < REPEATED_NETWORK_FAILURES) return "breadcrumb";
    }
    const key = [
      failure.stage,
      failure.code,
      failure.reason ?? "",
      failure.status ?? "",
      failure.transient ? "offline" : "",
    ].join("|");
    if (reported.has(key)) return failure.transient ? "breadcrumb" : "skip";
    reported.add(key);
    return "event";
  };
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
    transient: NETWORK_MESSAGE.test(rawMessage),
  };
}
