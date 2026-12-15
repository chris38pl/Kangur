type TranslateFn = (key: string, options?: { defaultValue?: string }) => string;

export function getClerkErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;

  const err = error as {
    errors?: { code?: string }[];
    code?: string;
  };

  return err.errors?.[0]?.code ?? err.code ?? null;
}

/** No network, or Clerk gave no answer (`clerk-answer.ts`). A refusal by Clerk has its own code. */
export function isNetworkError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = getClerkErrorCode(error);
  if (code) return code === "network_error" || code === "failed_to_fetch";
  const msg = ((error as { message?: string }).message ?? "").toLowerCase();
  return (
    msg.includes("network") ||
    msg.includes("fetch") ||
    msg.includes("offline") ||
    msg.includes("internet")
  );
}

/**
 * Prefer i18n strings keyed by Clerk error `code`.
 * Never surface Clerk's English API messages when UI language is PL/EN.
 */
export function getClerkErrorMessage(
  error: unknown,
  t: TranslateFn,
  fallbackKey: string,
): string {
  const code = getClerkErrorCode(error);
  if (code) {
    const translated = t(`auth.errors.clerk.${code}`, {
      defaultValue: "",
    });
    if (translated) return translated;
  }

  return t(fallbackKey);
}

/**
 * For signing in and up: without a network the message says so. The fallbacks there blame the
 * password, the e-mail or the code.
 */
export function getAuthErrorMessage(
  error: unknown,
  t: TranslateFn,
  fallbackKey: string,
): string {
  if (isNetworkError(error)) return t("auth.errors.NETWORK_ERROR");
  return getClerkErrorMessage(error, t, fallbackKey);
}
