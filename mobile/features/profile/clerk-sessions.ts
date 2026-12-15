import { noClerkAnswer, requireClerkAnswer } from "@/features/auth/clerk-answer";

/** The devices signed in to the account, and signing them out (see `auth/clerk-answer.ts`). */

type Session = {
  id: string;
  latestActivity?: unknown;
  revoke: () => Promise<unknown>;
};

type Person<S extends Session> = { getSessions: () => Promise<S[]> };

/**
 * This phone is always on Clerk's list. An empty list is a lost request: the library returns it in
 * place of an error.
 */
export async function getSessions<S extends Session>(user: Person<S>): Promise<S[]> {
  const sessions = await user.getSessions();
  if (sessions.length > 0) return sessions;
  // The library keeps the list on the person, an empty one too. Without this every next try would
  // get it again, also after the network is back.
  Object.assign(user, { cachedSessionsWithActivities: null });
  throw noClerkAnswer();
}

export async function revokeSession(user: Person<Session>, sessionId: string): Promise<void> {
  const target = (await getSessions(user)).find((s) => s.id === sessionId);
  if (!target) throw new Error("Session not found");
  await requireClerkAnswer(target, () => target.revoke());
}

/** Counts only the devices Clerk confirmed. */
export async function revokeOtherSessions(
  user: Person<Session>,
  currentSessionId: string | null | undefined,
): Promise<{ ok: number; total: number }> {
  const others = (await getSessions(user)).filter((s) => s.id !== currentSessionId);
  const results = await Promise.allSettled(
    others.map((s) => requireClerkAnswer(s, () => s.revoke())),
  );
  const ok = results.filter((r) => r.status === "fulfilled").length;
  return { ok, total: others.length };
}
