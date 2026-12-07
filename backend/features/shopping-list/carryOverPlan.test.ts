import assert from "node:assert/strict";
import test from "node:test";

import {
  carryOverNameKey,
  planCarryOver,
  type CarryOverSourceItem,
} from "./carryOverPlan.ts";

function item(
  id: string,
  name: string,
  status: CarryOverSourceItem["status"],
  clientId: string | null = null,
): CarryOverSourceItem {
  return { id, clientId, name, amount: null, note: null, category: "other", status };
}

const source = [
  item("a", "Awokado", "unavailable"),
  item("b", "Chleb", "bought"),
  item("c", "Kolendra", "unavailable", "local-c"),
  item("d", "Papier do pieczenia", "pending"),
  item("e", "Mleko owsiane", "removed"),
];

test("carries picked products that were not bought, in list order", () => {
  const plan = planCarryOver({
    sourceItems: source,
    pickedIds: ["d", "a", "c"],
    targetItems: [],
  });
  assert.deepEqual(
    plan.add.map((i) => i.name),
    ["Awokado", "Kolendra", "Papier do pieczenia"],
  );
  assert.equal(plan.skippedCount, 0);
});

test("never carries bought or removed products, even when picked", () => {
  const plan = planCarryOver({
    sourceItems: source,
    pickedIds: ["b", "e"],
    targetItems: [],
  });
  assert.deepEqual(plan.add, []);
  assert.equal(plan.skippedCount, 0);
});

test("a picked id matches the clientId of a product added offline", () => {
  const plan = planCarryOver({
    sourceItems: source,
    pickedIds: ["local-c"],
    targetItems: [],
  });
  assert.deepEqual(plan.add.map((i) => i.id), ["c"]);
});

test("skips names already on the target, whatever their case or spaces", () => {
  const plan = planCarryOver({
    sourceItems: source,
    pickedIds: ["a", "c"],
    targetItems: [
      { name: "  AWOKADO ", normalizedName: null },
      { name: "Kolendra", normalizedName: "kolendra" },
    ],
  });
  assert.deepEqual(plan.add, []);
  assert.equal(plan.skippedCount, 2);
});

test("the same name picked twice is added once", () => {
  const plan = planCarryOver({
    sourceItems: [item("a", "Awokado", "unavailable"), item("a2", "awokado", "pending")],
    pickedIds: ["a", "a2"],
    targetItems: [],
  });
  assert.deepEqual(plan.add.map((i) => i.id), ["a"]);
  assert.equal(plan.skippedCount, 1);
});

test("unknown ids are ignored", () => {
  const plan = planCarryOver({
    sourceItems: source,
    pickedIds: ["nope"],
    targetItems: [],
  });
  assert.deepEqual(plan.add, []);
});

test("name key trims, joins spaces and lowers case", () => {
  assert.equal(carryOverNameKey("  Mleko   Owsiane "), "mleko owsiane");
});
