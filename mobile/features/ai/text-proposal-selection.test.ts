/**
 * Run from mobile/: pnpm test:text-review
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  NO_CHOICES,
  countKept,
  groupRows,
  looseRows,
  reviewedOperations,
  type ReviewGroup,
  type ReviewRow,
} from "./text-proposal-selection.ts";

const row = (id: string, name: string, groupId: string | null = null): ReviewRow => ({
  proposalRowId: id,
  op: "create",
  name,
  groupId,
});

const groups: ReviewGroup[] = [
  { groupId: "d1", kind: "dish", title: "Rosół", alternative: row("d1-alt", "Rosół", "d1") },
  { groupId: "w1", kind: "wish", title: "Coś na grilla", alternative: row("w1-alt", "Coś na grilla", "w1") },
];

const operations: ReviewRow[] = [
  row("1", "Kiełbasa"),
  row("2", "Pomarańcze"),
  row("d1-1", "Marchew", "d1"),
  row("d1-2", "Sól", "d1"),
  row("w1-1", "Karkówka", "w1"),
  row("w1-2", "Pieczarki", "w1"),
];

const kept = (rows: ReviewRow[]) =>
  rows.filter((r) => r.op !== "ignore").map((r) => r.proposalRowId);

test("rows are split into typed products and groups", () => {
  assert.deepEqual(looseRows(operations, groups).map((r) => r.name), ["Kiełbasa", "Pomarańcze"]);
  assert.deepEqual(groupRows(operations, "d1").map((r) => r.name), ["Marchew", "Sól"]);
});

test("without choices every row is added and no alternative", () => {
  const out = reviewedOperations({ operations, groups }, NO_CHOICES);
  assert.deepEqual(kept(out), ["1", "2", "d1-1", "d1-2", "w1-1", "w1-2"]);
  assert.equal(countKept(out), 6);
});

test("unticked rows are sent as ignore", () => {
  const out = reviewedOperations(
    { operations, groups },
    { ...NO_CHOICES, off: new Set(["d1-2", "2"]) },
  );
  assert.deepEqual(kept(out), ["1", "d1-1", "w1-1", "w1-2"]);
  assert.equal(out.length, operations.length);
});

test("a swapped group adds only its alternative row", () => {
  const out = reviewedOperations(
    { operations, groups },
    { ...NO_CHOICES, swapped: new Set(["w1"]) },
  );
  assert.deepEqual(kept(out), ["1", "2", "d1-1", "d1-2", "w1-alt"]);
});

test("a rejected group adds nothing, even when swapped", () => {
  const out = reviewedOperations(
    { operations, groups },
    { off: new Set(), swapped: new Set(["d1"]), rejected: new Set(["d1"]) },
  );
  assert.deepEqual(kept(out), ["1", "2", "w1-1", "w1-2"]);
});

test("the same product is created once", () => {
  const out = reviewedOperations(
    {
      operations: [row("1", "Jajka"), row("d1-1", "jajka", "d1"), row("d1-2", "Mąka", "d1")],
      groups,
    },
    NO_CHOICES,
  );
  assert.deepEqual(kept(out), ["1", "d1-2"]);
});

test("a proposal without groups behaves like before", () => {
  const out = reviewedOperations({ operations: [row("1", "Mleko"), row("2", "Chleb")] }, NO_CHOICES);
  assert.deepEqual(kept(out), ["1", "2"]);
});
