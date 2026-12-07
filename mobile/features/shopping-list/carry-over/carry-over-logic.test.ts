import assert from "node:assert/strict";
import test from "node:test";

import {
  carryOverCandidates,
  defaultCarryOverTarget,
  describeCarryOver,
  initialCarryOverSelection,
  keepCarryOverTarget,
  openCarryOverTargets,
  pickedCarryOverItems,
  toggleCarryOverItem,
  unselectedCarryOverCount,
  type CarryOverItem,
  type CarryOverList,
} from "./carry-over-logic.ts";

const items: CarryOverItem[] = [
  { id: "p", name: "Papier do pieczenia", status: "pending" },
  { id: "a", name: "Awokado", status: "unavailable" },
  { id: "b", name: "Chleb", status: "bought" },
  { id: "k", name: "Kolendra", status: "unavailable" },
  { id: "r", name: "Sól", status: "removed" },
];

const lists: CarryOverList[] = [
  { id: "src", name: "Zakupy na weekend", status: "active" },
  { id: "sr", name: "Środa", status: "active" },
  { id: "old", name: "Do dokupienia", status: "archived" },
];

test("offer shows Nie było first, then unticked; bought and removed never", () => {
  const { missing, unticked } = carryOverCandidates(items);
  assert.deepEqual(missing.map((i) => i.id), ["a", "k"]);
  assert.deepEqual(unticked.map((i) => i.id), ["p"]);
});

test("every Nie było product starts picked, unticked ones do not", () => {
  assert.deepEqual([...initialCarryOverSelection(items)].sort(), ["a", "k"]);
});

test("a tap unpicks and picks again", () => {
  const start = initialCarryOverSelection(items);
  const off = toggleCarryOverItem(start, "a");
  assert.equal(off.has("a"), false);
  assert.equal(start.has("a"), true, "the old set stays as it was");
  assert.equal(toggleCarryOverItem(off, "a").has("a"), true);
});

test("picked products keep the order of the offer; left out are counted", () => {
  const selected = new Set(["p", "k"]);
  assert.deepEqual(pickedCarryOverItems(items, selected).map((i) => i.id), ["k", "p"]);
  assert.equal(unselectedCarryOverCount(items, selected), 1);
});

test("targets are open lists other than the finished one", () => {
  assert.deepEqual(openCarryOverTargets(lists, "src").map((l) => l.id), ["sr"]);
});

test("default is a new list named Do dokupienia", () => {
  assert.deepEqual(defaultCarryOverTarget(lists, "src", "Do dokupienia"), {
    kind: "new",
    name: "Do dokupienia",
  });
});

test("an open list with the default name becomes the default target", () => {
  const withOpen: CarryOverList[] = [
    ...lists,
    { id: "dd", name: " do  Dokupienia ", status: "active" },
  ];
  assert.deepEqual(defaultCarryOverTarget(withOpen, "src", "Do dokupienia"), {
    kind: "list",
    listId: "dd",
    name: " do  Dokupienia ",
  });
});

test("the finished list never becomes the target, even with the default name", () => {
  const self: CarryOverList[] = [{ id: "src", name: "Do dokupienia", status: "active" }];
  assert.equal(defaultCarryOverTarget(self, "src", "Do dokupienia").kind, "new");
});

test("a picked list that is gone falls back to the default", () => {
  const picked = { kind: "list" as const, listId: "gone", name: "Gone" };
  assert.deepEqual(keepCarryOverTarget(picked, lists, "src", "Do dokupienia"), {
    kind: "new",
    name: "Do dokupienia",
  });
  const stays = { kind: "list" as const, listId: "sr", name: "Środa" };
  assert.deepEqual(keepCarryOverTarget(stays, lists, "src", "Do dokupienia"), stays);
});

test("done view: mine or someone else's, fallback name, open only while active", () => {
  const record = {
    listId: "dd",
    listName: "Do dokupienia",
    listStatus: "active" as const,
    actorUserId: "u1",
    actorDisplayName: null,
    itemCount: 3,
  };
  const mine = describeCarryOver(record, "u1", "Domownik");
  assert.equal(mine.byMe, true);
  assert.equal(mine.canOpen, true);
  const theirs = describeCarryOver({ ...record, listStatus: "archived" }, "u2", "Domownik");
  assert.equal(theirs.byMe, false);
  assert.equal(theirs.actorName, "Domownik");
  assert.equal(theirs.canOpen, false);
});
