import assert from "node:assert/strict";
import test from "node:test";

import {
  deselectAll,
  selectAll,
  selectionCounts,
  toggleExcluded,
} from "./history-selection.ts";

const ids = ["mleko", "chleb", "jajka", "banany", "pomidory"];

test("everything starts picked: only Odznacz wszystko does something", () => {
  assert.deepEqual(selectionCounts(ids, new Set()), {
    selected: 5,
    total: 5,
    canSelectAll: false,
    canDeselectAll: true,
  });
});

test("Odznacz wszystko leaves out every product", () => {
  const excluded = deselectAll(ids);
  assert.deepEqual(selectionCounts(ids, excluded), {
    selected: 0,
    total: 5,
    canSelectAll: true,
    canDeselectAll: false,
  });
});

test("after Odznacz wszystko, tapping picks products one by one", () => {
  let excluded = deselectAll(ids);
  excluded = toggleExcluded(excluded, "mleko");
  excluded = toggleExcluded(excluded, "jajka");
  const counts = selectionCounts(ids, excluded);
  assert.equal(counts.selected, 2);
  assert.equal(counts.canSelectAll, true);
  assert.equal(counts.canDeselectAll, true);
  assert.deepEqual(
    ids.filter((id) => !excluded.has(id)),
    ["mleko", "jajka"],
  );
});

test("tapping a product twice puts it back", () => {
  const once = toggleExcluded(new Set(), "chleb");
  assert.equal(once.has("chleb"), true);
  assert.equal(toggleExcluded(once, "chleb").has("chleb"), false);
});

test("Zaznacz wszystko picks everything again", () => {
  const some = toggleExcluded(toggleExcluded(new Set(), "chleb"), "banany");
  assert.equal(selectionCounts(ids, some).selected, 3);
  assert.equal(selectionCounts(ids, selectAll()).selected, 5);
});

test("the toggle does not change the set it was given", () => {
  const excluded = new Set(["chleb"]);
  toggleExcluded(excluded, "mleko");
  assert.deepEqual([...excluded], ["chleb"]);
});

test("an id from an older proposal is not counted", () => {
  const counts = selectionCounts(ids, new Set(["stary-produkt"]));
  assert.equal(counts.selected, 5);
  assert.equal(counts.canSelectAll, false);
});

test("an empty proposal offers neither button", () => {
  assert.deepEqual(selectionCounts([], new Set()), {
    selected: 0,
    total: 0,
    canSelectAll: false,
    canDeselectAll: false,
  });
});
