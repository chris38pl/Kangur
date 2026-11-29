/**
 * The name field: what the server accepts (backend/lib/names/displayName.ts), checked
 * before sending. Pure, for node tests.
 */
export const DISPLAY_NAME_MAX = 30;

export function normalizeNameInput(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

/** Null when the name can be saved, or when the field is empty (skipping is allowed). */
export type NameProblem = "email" | "too_long" | null;

export function nameProblem(raw: string): NameProblem {
  const name = normalizeNameInput(raw);
  if (!name) return null;
  if (/[^\s@]+@[^\s@]+/.test(name)) return "email";
  if ([...name].length > DISPLAY_NAME_MAX) return "too_long";
  return null;
}

/** A name worth sending: not empty and without a problem. */
export function savableName(raw: string): string | null {
  const name = normalizeNameInput(raw);
  return name && nameProblem(name) === null ? name : null;
}

/**
 * The name the sign-in left on this phone (Clerk: the sign-up form, Google, Apple), to
 * fill in the field: the first name, else the last one, never an address. Mirrors the
 * server (backend/lib/names/displayName.ts, nameFromProvider).
 */
export function suggestedName(account: {
  firstName?: string | null;
  lastName?: string | null;
} | null | undefined): string | null {
  for (const raw of [account?.firstName, account?.lastName]) {
    const name = normalizeNameInput(raw ?? "");
    if (!name || nameProblem(name) === "email") continue;
    return [...name].slice(0, DISPLAY_NAME_MAX).join("").trim();
  }
  return null;
}

/** Where the suggested name came from, for "filled in from your Google account". */
export type NameSourceLabel = "google" | "apple" | "account";

export function nameSourceOf(providers: readonly string[]): NameSourceLabel {
  if (providers.some((provider) => provider.includes("google"))) return "google";
  if (providers.some((provider) => provider.includes("apple"))) return "apple";
  return "account";
}
