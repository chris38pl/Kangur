import { nameFromProvider } from "./displayName";

/**
 * An account without a name in Kangur gets the one its Google or Apple sign-in left in
 * Clerk, the next time the app opens (GET /me), with no script to run. Accounts made
 * before Kangur kept names need it, and so does one whose name reached Clerk late.
 * Clerk is asked only until a name is found: once per account and pause, never on the
 * hot path of other requests. A name typed in Kangur is never replaced. Pure: every outside
 * call is passed in, so tests need neither a database nor Clerk.
 */

export type ProviderNameUser = {
  id: string;
  clerkId: string;
  displayNameSource: string | null;
};

export type ProviderNameDeps = {
  /** First and last name Clerk holds for this account. */
  clerkName(clerkId: string): Promise<{ firstName: string | null; lastName: string | null }>;
  /** Writes only while the source is still null; false when nothing was written. */
  saveName(
    userId: string,
    fields: { displayName: string; lastNameInitial: string | null },
  ): Promise<boolean>;
  now(): number;
};

/** The app waits for /me at start: a slow Clerk answer is skipped and asked next time. */
export const PROVIDER_NAME_TIMEOUT_MS = 1500;
/** An account Clerk has no name for is asked again after this pause (per server instance). */
export const PROVIDER_NAME_PAUSE_MS = 6 * 60 * 60 * 1000;

const lastAsked = new Map<string, number>();
const MAX_REMEMBERED = 10_000;

export function forgetProviderNameAttempts(): void {
  lastAsked.clear();
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Clerk did not answer in time")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** True when a name from Clerk was just saved, and the caller should read the user again. */
export async function fillNameFromProvider(
  user: ProviderNameUser,
  deps: ProviderNameDeps,
): Promise<boolean> {
  if (user.displayNameSource !== null) return false;

  const now = deps.now();
  const asked = lastAsked.get(user.id);
  if (asked !== undefined && now - asked < PROVIDER_NAME_PAUSE_MS) return false;
  if (lastAsked.size >= MAX_REMEMBERED) lastAsked.clear();
  lastAsked.set(user.id, now);

  try {
    const clerk = await withTimeout(deps.clerkName(user.clerkId), PROVIDER_NAME_TIMEOUT_MS);
    const { displayName, lastNameInitial } = nameFromProvider(clerk.firstName, clerk.lastName);
    if (!displayName) return false;
    const saved = await deps.saveName(user.id, { displayName, lastNameInitial });
    if (saved) lastAsked.delete(user.id);
    return saved;
  } catch (error) {
    console.warn("[names]", "ProviderNameUnavailable", {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}
