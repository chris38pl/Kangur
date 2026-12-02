import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  HINTS,
  REPLAYED_WITH_GUIDE,
  parseSeenHints,
  seenHintsStorageKey,
  shouldShowStartShoppingTip,
  withSeenHint,
  withoutSeenHints,
} from "./seen-hints.ts";

describe("seen hints", () => {
  it("keeps one record per account", () => {
    assert.equal(seenHintsStorageKey("user_a"), "kangur.hints.v1.user_a");
    assert.notEqual(seenHintsStorageKey("user_a"), seenHintsStorageKey("user_b"));
  });

  it("reads only known names, once each", () => {
    const raw = JSON.stringify([HINTS.homeTour, "something_else", HINTS.homeTour, 3]);
    assert.deepEqual(parseSeenHints(raw), [HINTS.homeTour]);
  });

  it("treats missing or broken storage as nothing seen", () => {
    assert.deepEqual(parseSeenHints(null), []);
    assert.deepEqual(parseSeenHints("{oops"), []);
    assert.deepEqual(parseSeenHints(JSON.stringify({ a: 1 })), []);
  });

  it("adds a name once", () => {
    const once = withSeenHint([], HINTS.listFirstItem);
    assert.deepEqual(withSeenHint(once, HINTS.listFirstItem), [HINTS.listFirstItem]);
  });

  it("replaying the guide brings back the list tips", () => {
    const seen = [HINTS.homeTour, HINTS.listFirstItem, HINTS.listStartShopping];
    assert.deepEqual(withoutSeenHints(seen, REPLAYED_WITH_GUIDE), [HINTS.homeTour]);
  });
});

describe("start shopping tip", () => {
  const base = { seen: false, canStartShopping: true };

  it("shows when an added product makes three", () => {
    assert.equal(shouldShowStartShoppingTip({ ...base, previousCount: 2, count: 3 }), true);
  });

  it("shows for a list that already had more, after the next add", () => {
    assert.equal(shouldShowStartShoppingTip({ ...base, previousCount: 12, count: 13 }), true);
  });

  it("does not show on opening a list or below three", () => {
    assert.equal(shouldShowStartShoppingTip({ ...base, previousCount: null, count: 12 }), false);
    assert.equal(shouldShowStartShoppingTip({ ...base, previousCount: 1, count: 2 }), false);
    assert.equal(shouldShowStartShoppingTip({ ...base, previousCount: 4, count: 3 }), false);
  });

  it("does not show once seen or when shopping cannot start", () => {
    assert.equal(
      shouldShowStartShoppingTip({ ...base, seen: true, previousCount: 2, count: 3 }),
      false,
    );
    assert.equal(
      shouldShowStartShoppingTip({ ...base, canStartShopping: false, previousCount: 2, count: 3 }),
      false,
    );
  });
});
