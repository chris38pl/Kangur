import assert from "node:assert/strict";
import test from "node:test";

import { AUTO_REFRESH_MS, REFRESH_LABEL, refreshDelay } from "@/lib/admin/refreshRules";

const HOUR = 60 * 60 * 1000;
const T = Date.UTC(2026, 11, 9, 13, 5);

test("a page asks again by itself once an hour, not more often", () => {
  assert.equal(AUTO_REFRESH_MS, HOUR);
  assert.equal(refreshDelay(T, T), HOUR);
  assert.equal(refreshDelay(T, T + 59 * 60 * 1000), 60 * 1000);
});

test("data an hour old or older is due now", () => {
  assert.equal(refreshDelay(T, T + HOUR), 0);
  assert.equal(refreshDelay(T, T + 9 * HOUR), 0);
});

test("a clock turned back never stretches the wait past an hour", () => {
  assert.equal(refreshDelay(T, T - 3 * HOUR), HOUR);
});

test("the button labels use no dashes", () => {
  for (const label of Object.values(REFRESH_LABEL)) assert.doesNotMatch(label, /[–—]/);
});
