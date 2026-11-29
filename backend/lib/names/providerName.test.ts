import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import {
  PROVIDER_NAME_PAUSE_MS,
  PROVIDER_NAME_TIMEOUT_MS,
  fillNameFromProvider,
  forgetProviderNameAttempts,
  type ProviderNameDeps,
} from "@/lib/names/providerName";

type Clerk = { firstName: string | null; lastName: string | null };

function world(clerk: Clerk | (() => Promise<Clerk>)) {
  const calls = { clerk: 0, saved: [] as Array<{ userId: string; displayName: string; lastNameInitial: string | null }> };
  let clock = Date.UTC(2026, 10, 29, 12);
  const deps: ProviderNameDeps = {
    clerkName: async () => {
      calls.clerk += 1;
      return typeof clerk === "function" ? clerk() : clerk;
    },
    saveName: async (userId, fields) => {
      calls.saved.push({ userId, ...fields });
      return true;
    },
    now: () => clock,
  };
  return { deps, calls, advance: (ms: number) => (clock += ms) };
}

beforeEach(() => forgetProviderNameAttempts());

test("an old account without a name gets the one from Google or Apple", async () => {
  const { deps, calls } = world({ firstName: "Krzysztof", lastName: "Krawiec" });
  const filled = await fillNameFromProvider({ id: "u1", clerkId: "c1", displayNameSource: null }, deps);
  assert.equal(filled, true);
  assert.deepEqual(calls.saved, [{ userId: "u1", displayName: "Krzysztof", lastNameInitial: "K" }]);
});

test("a name typed in Kangur or already copied is never asked for again", async () => {
  const { deps, calls } = world({ firstName: "Clerk", lastName: null });
  assert.equal(await fillNameFromProvider({ id: "u1", clerkId: "c1", displayNameSource: "user" }, deps), false);
  assert.equal(await fillNameFromProvider({ id: "u2", clerkId: "c2", displayNameSource: "provider" }, deps), false);
  assert.equal(calls.clerk, 0);
});

test("no name in Clerk: nothing written, asked again only after a pause", async () => {
  const { deps, calls, advance } = world({ firstName: null, lastName: null });
  const user = { id: "u1", clerkId: "c1", displayNameSource: null };
  assert.equal(await fillNameFromProvider(user, deps), false);
  assert.equal(await fillNameFromProvider(user, deps), false);
  assert.equal(calls.clerk, 1);
  advance(PROVIDER_NAME_PAUSE_MS + 1);
  await fillNameFromProvider(user, deps);
  assert.equal(calls.clerk, 2);
  assert.deepEqual(calls.saved, []);
});

test("Clerk failing or too slow never breaks /me", async (t) => {
  const failing = world(() => Promise.reject(new Error("Too Many Requests")));
  assert.equal(
    await fillNameFromProvider({ id: "u1", clerkId: "c1", displayNameSource: null }, failing.deps),
    false,
  );

  t.mock.timers.enable({ apis: ["setTimeout"] });
  const slow = world(() => new Promise<Clerk>(() => undefined));
  const pending = fillNameFromProvider({ id: "u2", clerkId: "c2", displayNameSource: null }, slow.deps);
  t.mock.timers.tick(PROVIDER_NAME_TIMEOUT_MS + 1);
  assert.equal(await pending, false);
  assert.deepEqual(slow.calls.saved, []);
});
