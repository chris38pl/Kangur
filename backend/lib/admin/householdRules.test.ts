import assert from "node:assert/strict";
import test from "node:test";

import {
  hiddenHouseholdsSentence,
  householdPassesTagged,
  householdsHref,
  householdView,
  readHouseholdQuery,
  selectHouseholds,
  type HouseholdMember,
  type HouseholdQuery,
  type HouseholdRow,
} from "@/lib/admin/householdRules";

const NOW = new Date("2026-12-08T09:00:00Z");

function member(id: string, displayName: string, accountTag = "regular"): HouseholdMember {
  return { id, email: `${id}@example.com`, displayName, lastNameInitial: null, accountTag };
}

function home(id: string, facts: Partial<HouseholdRow>): HouseholdRow {
  return {
    id,
    name: "Dom",
    createdAt: new Date("2026-12-01T10:00:00Z"),
    automatic: true,
    members: [],
    lists: 0,
    finishedShopping: 0,
    ai: 0,
    lastActiveAt: null,
    plan: "free",
    planEnds: null,
    ...facts,
  };
}

const ROWS: HouseholdRow[] = [
  home("nowakow", {
    name: "Dom Nowaków",
    members: [member("tomek", "Tomek"), member("kasia", "Kasia")],
    lists: 6,
    finishedShopping: 2,
    ai: 3,
    lastActiveAt: new Date("2026-12-08T06:40:00Z"),
    plan: "trial",
    planEnds: new Date("2026-12-29T10:00:00Z"),
  }),
  home("mieszkanie", {
    name: "Mieszkanie",
    automatic: false,
    members: [member("piotr", "Piotr")],
    lists: 5,
    ai: 6,
    lastActiveAt: new Date("2026-12-08T06:58:00Z"),
  }),
  home("dom-oli", {
    members: [member("ola", "Ola")],
    lists: 1,
    lastActiveAt: new Date("2026-12-07T21:44:00Z"),
  }),
  home("admina", {
    name: "Dom Admina",
    members: [member("admin", "Admin", "own"), member("ania", "Ania")],
    lists: 31,
    plan: "manual",
    lastActiveAt: new Date("2026-12-07T13:10:00Z"),
  }),
  home("testowy", {
    members: [member("ewa", "Ewa", "test")],
    lastActiveAt: new Date("2026-12-07T22:02:00Z"),
  }),
  home("pusty", { name: "Pusty", members: [] }),
];

function query(changes: Partial<HouseholdQuery> = {}): HouseholdQuery {
  return { ...readHouseholdQuery({}), ...changes };
}

const ids = (rows: readonly HouseholdRow[]) => rows.map((row) => row.id);

test("default: homes with someone ordinary in them, the most recent first", () => {
  const result = selectHouseholds(ROWS, query());
  assert.deepEqual(ids(result.rows), ["mieszkanie", "nowakow", "dom-oli", "admina"]);
  assert.equal(result.households, 4);
  assert.equal(result.hiddenTagged, 2);
  assert.equal(
    hiddenHouseholdsSentence(2),
    "Ukryto 2 domy bez zwykłych kont, na przykład tylko z Twoim kontem.",
  );
});

test("account switch for homes", () => {
  assert.equal(householdPassesTagged(ROWS[3]!, "hide"), true);
  assert.equal(householdPassesTagged(ROWS[3]!, "only"), true);
  assert.equal(householdPassesTagged(ROWS[4]!, "hide"), false);
  assert.equal(householdPassesTagged(ROWS[5]!, "hide"), false);
  assert.equal(householdPassesTagged(ROWS[5]!, "only"), false);
  assert.deepEqual(ids(selectHouseholds(ROWS, query({ tagged: "only" })).rows), ["testowy", "admina"]);
  assert.equal(selectHouseholds(ROWS, query({ tagged: "show" })).total, 6);
});

test("shared homes and plans filter, and each counts with the other one on", () => {
  const shared = selectHouseholds(ROWS, query({ shared: true }));
  assert.deepEqual(ids(shared.rows), ["nowakow", "admina"]);
  assert.equal(shared.planCounts.get("trial"), 1);
  assert.equal(shared.planCounts.get("manual"), 1);
  assert.equal(shared.planCounts.get("free"), undefined);
  assert.equal(shared.sharedCount, 2);

  const free = selectHouseholds(ROWS, query({ plan: "free" }));
  assert.deepEqual(ids(free.rows), ["mieszkanie", "dom-oli"]);
  assert.equal(free.sharedCount, 0);
});

test("search by home name or by a person in it", () => {
  assert.deepEqual(ids(selectHouseholds(ROWS, query({ q: "nowakow" })).rows), ["nowakow"]);
  assert.deepEqual(ids(selectHouseholds(ROWS, query({ q: "kasia" })).rows), ["nowakow"]);
  assert.deepEqual(ids(selectHouseholds(ROWS, query({ q: "ania@example" })).rows), ["admina"]);
});

test("sorting by people, lists, shopping and name", () => {
  assert.deepEqual(ids(selectHouseholds(ROWS, query({ sort: "osoby" })).rows).slice(0, 2), [
    "nowakow",
    "admina",
  ]);
  assert.deepEqual(ids(selectHouseholds(ROWS, query({ sort: "listy" })).rows)[0], "admina");
  assert.deepEqual(ids(selectHouseholds(ROWS, query({ sort: "zakupy" })).rows)[0], "nowakow");
  assert.deepEqual(ids(selectHouseholds(ROWS, query({ sort: "nazwa" })).rows), [
    "dom-oli",
    "admina",
    "nowakow",
    "mieszkanie",
  ]);
});

test("query from the address and links back to it", () => {
  const read = readHouseholdQuery({ wspolne: "1", plan: "proba", sort: "osoby", strona: "2" });
  assert.deepEqual(read, {
    q: "",
    sort: "osoby",
    shared: true,
    plan: "trial",
    tagged: "hide",
    page: 2,
  });
  assert.equal(householdsHref(read), "/admin/domy?sort=osoby&wspolne=1&plan=proba");
  assert.equal(householdsHref(query(), { page: 2 }), "/admin/domy?strona=2");
  assert.equal(readHouseholdQuery({ wspolne: "tak" }).shared, false);
});

test("a row as the table shows it", () => {
  const nowakow = householdView(ROWS[0]!, NOW);
  assert.equal(nowakow.memberNames, "Tomek, Kasia");
  assert.equal(nowakow.memberCount, 2);
  assert.equal(nowakow.planLabel, "Okres próbny");
  assert.equal(nowakow.planEnd, "do 29 XII");
  assert.deepEqual(nowakow.tags, []);
  assert.equal(nowakow.lastActive, "dziś 7:40");

  assert.deepEqual(householdView(ROWS[3]!, NOW).tags, ["Moje"]);
  assert.equal(householdView(ROWS[5]!, NOW).memberNames, "Nikogo w domu");
  assert.equal(householdView(ROWS[5]!, NOW).lastActive, "nic jeszcze");

  const big = home("duzy", {
    members: ["Ala", "Bea", "Cyd", "Dor", "Ema"].map((name) => member(name.toLowerCase(), name)),
  });
  assert.equal(householdView(big, NOW).memberNames, "Ala, Bea, Cyd i 2 osoby więcej");
});
