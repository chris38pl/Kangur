/**
 * Did Clerk answer? For every account action that sends something to Clerk.
 *
 * Without a network Clerk's library does not throw on a phone. React Native has no
 * `navigator.onLine`, so the library takes every lost request for "offline", warns in the console
 * and resolves as if all went well. A screen that trusts it says "done" although nothing was sent.
 *
 * The library has a switch for this (`rethrowOfflineNetworkErrors`), but one for all requests at
 * once. With it Clerk does not load without a network, and `getToken()` waits for minutes instead
 * of answering at once, which holds up the queue of offline changes. So each action asks here.
 */

/**
 * The part of each object that every answer from Clerk builds anew. After the call it is either
 * new, or Clerk did not answer.
 */
const REBUILT_BY_AN_ANSWER = [
  "emailAddresses", // `user`
  "firstFactorVerification", // `signIn`
  "verifications", // `signUp`
  "latestActivity", // a signed-in device from `user.getSessions()`
  "provider", // a Google or Apple account: no longer there after `destroy()`
] as const;

type ClerkObject = { [part in (typeof REBUILT_BY_AN_ANSWER)[number]]?: unknown };

/** Has the code of Clerk's own error for a lost network: messages and analytics know it. */
export function noClerkAnswer(): Error & { code: string } {
  return Object.assign(new Error("Clerk did not answer"), { code: "network_error" });
}

/**
 * Runs a Clerk call and throws when no answer came. `object` is the one whose method is called.
 *
 * Not for `user.setProfileImage()` and `user.createExternalAccount()`: their answer is a new
 * object and the person stays as they were (for pictures see `profile/profile-photo.ts`).
 */
export async function requireClerkAnswer<T>(
  object: ClerkObject,
  call: () => Promise<T>,
): Promise<T> {
  const part = REBUILT_BY_AN_ANSWER.find((name) => name in object);
  if (!part) throw new Error("Not an object Clerk's answers rebuild");
  const before = object[part];
  const result = await call();
  if (object[part] === before) throw noClerkAnswer();
  return result;
}
