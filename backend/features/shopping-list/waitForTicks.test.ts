import assert from "node:assert/strict";
import test from "node:test";

import { waitUntilNoPendingItems } from "./waitForTicks.ts";

/** A fake clock: sleep moves time forward, nothing really waits. */
function clock() {
  let t = 0;
  return {
    now: () => t,
    sleep: async (ms: number) => {
      t += ms;
    },
    get elapsed() {
      return t;
    },
  };
}

test("returns at once when nothing is pending", async () => {
  const c = clock();
  const left = await waitUntilNoPendingItems({
    countPending: async () => 0,
    now: c.now,
    sleep: c.sleep,
  });
  assert.equal(left, 0);
  assert.equal(c.elapsed, 0);
});

test("waits until the last ticks arrive (the 1 XII trip: 3 ticks in flight)", async () => {
  const c = clock();
  const pendingOverTime = [3, 2, 0];
  let calls = 0;
  const left = await waitUntilNoPendingItems({
    countPending: async () => pendingOverTime[Math.min(calls++, 2)]!,
    now: c.now,
    sleep: c.sleep,
    stepMs: 400,
  });
  assert.equal(left, 0);
  assert.equal(c.elapsed, 800);
});

test("gives up after the timeout and reports what is still pending", async () => {
  const c = clock();
  const left = await waitUntilNoPendingItems({
    countPending: async () => 1,
    now: c.now,
    sleep: c.sleep,
    timeoutMs: 6000,
    stepMs: 400,
  });
  assert.equal(left, 1);
  assert.ok(c.elapsed <= 6000);
  assert.ok(c.elapsed >= 5600);
});

test("a failing count never blocks the notification", async () => {
  const c = clock();
  const left = await waitUntilNoPendingItems({
    countPending: async () => {
      throw new Error("db down");
    },
    now: c.now,
    sleep: c.sleep,
  });
  assert.equal(left, 0);
});
