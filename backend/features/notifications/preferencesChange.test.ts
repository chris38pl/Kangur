import assert from "node:assert/strict";
import test from "node:test";

import { preferencesChange } from "./preferencesChange.ts";

const DEFAULTS = {
  silentMode: false,
  workspaceInvitations: true,
  shoppingStarted: true,
  shoppingFinished: true,
  shoppingListCreated: true,
  shoppingListDeleted: false,
  appUpdates: true,
  newFeatures: true,
  offersPromos: false,
};

test("names the switches turned off and on", () => {
  assert.deepEqual(
    preferencesChange(DEFAULTS, {
      ...DEFAULTS,
      shoppingStarted: false,
      offersPromos: true,
    }),
    {
      turned_off: ["shopping_started"],
      turned_on: ["offers_promos"],
      silent_mode: false,
    },
  );
});

test("silent mode on is a switch turned on", () => {
  assert.deepEqual(preferencesChange(DEFAULTS, { ...DEFAULTS, silentMode: true }), {
    turned_off: [],
    turned_on: ["silent_mode"],
    silent_mode: true,
  });
});

test("saving the same values sends nothing", () => {
  assert.equal(preferencesChange(DEFAULTS, { ...DEFAULTS }), null);
});

test("only switch names and booleans, no other fields of the row", () => {
  const change = preferencesChange(
    { ...DEFAULTS, userId: "user_1" } as typeof DEFAULTS,
    { ...DEFAULTS, newFeatures: false, userId: "user_1" } as typeof DEFAULTS,
  );
  assert.deepEqual(Object.keys(change ?? {}).sort(), [
    "silent_mode",
    "turned_off",
    "turned_on",
  ]);
  assert.deepEqual(change?.turned_off, ["new_features"]);
});
