/**
 * Why Google / Apple sign-in ended without a session, read from what Clerk's
 * `startOAuthFlow` returns (the same steps as Clerk's `useOAuth`). Short kinds
 * for `sign_up_failed`, never URLs, tokens, names or addresses.
 *
 * In 1.0.10 every failure read only `oauth_no_session`, so a window that never
 * opened (iOS, 0.4 s after the tap) looked the same as a person closing it.
 *
 * Plain code (no React Native), so `pnpm test:oauth` runs it.
 */

/**
 * A window closed this soon after the tap was never in front of the person:
 * Clerk's request alone takes about 0.4 s, and a person needs longer to close
 * the system sheet.
 */
export const QUICK_CLOSE_MS = 1500;

export type OAuthNoSession = {
  /**
   * `browser_cancel`, `browser_dismiss`, `browser_locked`: the sign-in window
   * gave no answer. `not_ready`: Clerk was still loading, no window opened.
   * `sign_in_<status>`: the window answered, the sign-in did not finish.
   * `sign_up_<status>`: a new account did not finish (`missing_requirements`).
   */
  reason: string;
  /** iOS sign-in window error number: 1 closed by the person, 2 and 3 no window to show it on. */
  browserError?: string;
  /** Clerk's first-factor status when the sign-in did not finish (`failed`, `expired`). */
  verification?: string;
  /** Fields a new account still lacks, comma-joined (`first_name,legal_accepted`). */
  missing?: string;
};

type FlowResult = {
  authSessionResult?: { type?: unknown; error?: unknown } | null;
  signIn?: {
    status?: unknown;
    firstFactorVerification?: { status?: unknown } | null;
  } | null;
  signUp?: { status?: unknown; missingFields?: unknown } | null;
};

const KIND = /^[a-z_]{1,40}$/;

function kind(value: unknown): string {
  return typeof value === "string" && KIND.test(value) ? value : "unknown";
}

/**
 * The number of an `ASWebAuthenticationSession` error. The message is in the
 * phone's language, the error domain and number are not.
 */
export function browserErrorNumber(error: unknown): string | undefined {
  if (typeof error !== "string" || !error.trim()) return undefined;
  const match = /WebAuthenticationSession\D{0,40}?(\d{1,3})/.exec(error);
  return match ? match[1] : "other";
}

export function describeOAuthNoSession(result: FlowResult | null | undefined): OAuthNoSession {
  const browser = result?.authSessionResult;
  // Clerk returns without opening a window while it is still loading.
  if (!browser) return { reason: "not_ready" };

  if (browser.type !== "success") {
    const type = kind(browser.type);
    const browserError = browserErrorNumber(browser.error);
    return {
      reason: type === "unknown" ? "browser_unknown" : `browser_${type}`,
      ...(browserError ? { browserError } : {}),
    };
  }

  const verification = kind(result?.signIn?.firstFactorVerification?.status);
  if (verification === "transferable") {
    const missingFields = result?.signUp?.missingFields;
    const missing = Array.isArray(missingFields)
      ? missingFields.map(kind).filter((f) => f !== "unknown").join(",")
      : "";
    return {
      reason: `sign_up_${kind(result?.signUp?.status)}`,
      ...(missing ? { missing } : {}),
    };
  }
  return { reason: `sign_in_${kind(result?.signIn?.status)}`, verification };
}

/**
 * Say that sign-in failed, unless the person closed a window they saw. Without
 * this, a window that never opened left a button that "does nothing".
 */
export function shouldShowOAuthFailure(outcome: OAuthNoSession, elapsedMs: number): boolean {
  const closed = outcome.reason === "browser_cancel" || outcome.reason === "browser_dismiss";
  return !closed || elapsedMs < QUICK_CLOSE_MS;
}
