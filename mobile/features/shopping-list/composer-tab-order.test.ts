import assert from "node:assert/strict";
import test from "node:test";

import { composerTabForEntry, composerTabKeys } from "./composer-tab-order.ts";

test("Danie is its own tab, after the text tab and before Historia", () => {
  assert.deepEqual(composerTabKeys({ showDish: true, showHistory: true }), [
    "manual",
    "text",
    "dish",
    "history",
  ]);
});

test("a tab whose feature is off is left out, the order stays", () => {
  assert.deepEqual(composerTabKeys({ showDish: false, showHistory: true }), [
    "manual",
    "text",
    "history",
  ]);
  assert.deepEqual(composerTabKeys({ showDish: true, showHistory: false }), [
    "manual",
    "text",
    "dish",
  ]);
  assert.deepEqual(composerTabKeys({ showDish: false, showHistory: false }), [
    "manual",
    "text",
  ]);
});

test("a list made with Z przepisu opens on the Danie tab", () => {
  assert.equal(composerTabForEntry("meal", { showDish: true }), "dish");
});

test("without the dish form, Z przepisu falls back to the text tab", () => {
  assert.equal(composerTabForEntry("meal", { showDish: false }), "text");
});

test("the AI ways open the text tab, Pusta lista the manual tab", () => {
  assert.equal(composerTabForEntry("ai", { showDish: true }), "text");
  assert.equal(composerTabForEntry("manual", { showDish: true }), "manual");
});
