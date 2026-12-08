import assert from "node:assert/strict";
import test from "node:test";

import {
  hiddenAccountsSentence,
  peopleHref,
  personView,
  phoneOf,
  readPeopleQuery,
  selectPeople,
  type PeopleQuery,
  type PersonRow,
} from "@/lib/admin/peopleRules";

const NOW = new Date("2026-12-08T09:00:00Z");

function person(id: string, facts: Partial<PersonRow>): PersonRow {
  return {
    id,
    email: `${id}@example.com`,
    displayName: null,
    lastNameInitial: null,
    accountTag: "regular",
    createdAt: new Date("2026-12-01T10:00:00Z"),
    lastActiveAt: null,
    platform: null,
    version: null,
    homes: ["Dom"],
    lists: 0,
    ai: 0,
    plan: "free",
    ...facts,
  };
}

const ROWS: PersonRow[] = [
  person("marta", {
    displayName: "Marta",
    lastNameInitial: "Z",
    lastActiveAt: new Date("2026-12-08T08:59:00Z"),
    platform: "ios",
    version: "1.0.10",
    homes: ["Dom Zielińskich"],
    lists: 9,
    ai: 4,
    plan: "trial",
  }),
  person("piotr", {
    displayName: "Piotr",
    lastNameInitial: "K",
    lastActiveAt: new Date("2026-12-08T06:00:00Z"),
    platform: "android",
    lists: 5,
    ai: 6,
  }),
  person("lucja", {
    displayName: "Łucja",
    createdAt: new Date("2026-12-07T21:00:00Z"),
    lastActiveAt: new Date("2026-12-07T21:00:00Z"),
    platform: "android",
    lists: 1,
  }),
  person("lena", { displayName: "Lena", createdAt: new Date("2026-11-20T10:00:00Z") }),
  person("ewa", {
    displayName: "Ewa",
    accountTag: "test",
    lastActiveAt: new Date("2026-12-08T08:00:00Z"),
    platform: "android",
  }),
  person("admin", {
    displayName: "Admin",
    accountTag: "own",
    lastActiveAt: new Date("2026-12-07T13:00:00Z"),
    platform: "ios",
    lists: 31,
    ai: 19,
    plan: "manual",
    homes: ["Dom Admina"],
  }),
];

function query(changes: Partial<PeopleQuery> = {}): PeopleQuery {
  return { ...readPeopleQuery({}), ...changes };
}

const ids = (rows: readonly PersonRow[]) => rows.map((row) => row.id);

test("default: ordinary accounts, the most recent first, unknown last", () => {
  const result = selectPeople(ROWS, query());
  assert.deepEqual(ids(result.rows), ["marta", "piotr", "lucja", "lena"]);
  assert.equal(result.accounts, 4);
  assert.equal(result.hiddenTagged, 2);
  assert.equal(hiddenAccountsSentence(result.hiddenTagged), "Ukryto 2 konta z etykietą Moje, Test albo Recenzja.");
  assert.equal(hiddenAccountsSentence(0), "");
});

test("account switch: everyone, or only test and own accounts", () => {
  assert.equal(selectPeople(ROWS, query({ tagged: "show" })).total, 6);
  const only = selectPeople(ROWS, query({ tagged: "only" }));
  assert.deepEqual(ids(only.rows), ["ewa", "admin"]);
  assert.equal(only.hiddenTagged, 0);
});

test("search finds names without Polish marks, e-mails and home names", () => {
  assert.deepEqual(ids(selectPeople(ROWS, query({ q: "lucja" })).rows), ["lucja"]);
  assert.deepEqual(ids(selectPeople(ROWS, query({ q: "zielinskich" })).rows), ["marta"]);
  assert.deepEqual(ids(selectPeople(ROWS, query({ q: "piotr@example" })).rows), ["piotr"]);
  assert.equal(selectPeople(ROWS, query({ q: "nikt taki" })).total, 0);
});

test("phone and plan chips filter, and each counts with the other one on", () => {
  const android = selectPeople(ROWS, query({ phone: "android" }));
  assert.deepEqual(ids(android.rows), ["piotr", "lucja"]);
  assert.equal(android.planCounts.get("free"), 2);
  assert.equal(android.planCounts.get("trial"), undefined);
  assert.equal(android.phoneCounts.get("iphone"), 1);
  assert.equal(android.phoneCounts.get("inne"), 1);

  const trial = selectPeople(ROWS, query({ plan: "trial" }));
  assert.deepEqual(ids(trial.rows), ["marta"]);
  assert.equal(trial.phoneCounts.get("iphone"), 1);
  assert.equal(trial.phoneCounts.get("android"), undefined);

  assert.equal(phoneOf("web"), "inne");
  assert.equal(phoneOf(null), "inne");
});

test("sorting by lists, AI, plan, new and name", () => {
  assert.deepEqual(ids(selectPeople(ROWS, query({ sort: "listy" })).rows), [
    "marta",
    "piotr",
    "lucja",
    "lena",
  ]);
  assert.deepEqual(ids(selectPeople(ROWS, query({ sort: "ai" })).rows).slice(0, 2), ["piotr", "marta"]);
  assert.deepEqual(ids(selectPeople(ROWS, query({ sort: "plan" })).rows)[0], "marta");
  assert.deepEqual(ids(selectPeople(ROWS, query({ sort: "nowe" })).rows)[0], "lucja");
  // Polish order: L before Ł.
  assert.deepEqual(ids(selectPeople(ROWS, query({ sort: "nazwa" })).rows), [
    "lena",
    "lucja",
    "marta",
    "piotr",
  ]);
});

test("query from the address and links back to it", () => {
  const read = readPeopleQuery({
    q: " ania ",
    sort: "listy",
    telefon: "iphone",
    plan: "reczne",
    testowe: "tylko",
    strona: "2",
  });
  assert.deepEqual(read, {
    q: "ania",
    sort: "listy",
    phone: "iphone",
    plan: "manual",
    tagged: "only",
    page: 2,
  });
  assert.deepEqual(readPeopleQuery({ sort: "x", telefon: "nokia", plan: "gold" }), {
    q: "",
    sort: "ostatnio",
    phone: null,
    plan: null,
    tagged: "hide",
    page: 1,
  });

  assert.equal(peopleHref(query()), "/admin/ludzie");
  // A new filter starts at page 1; paging keeps the filters.
  assert.equal(
    peopleHref({ ...read }, { sort: "ai" }),
    "/admin/ludzie?q=ania&sort=ai&telefon=iphone&plan=reczne&testowe=tylko",
  );
  assert.equal(peopleHref(query({ tagged: "show" }), { page: 3 }), "/admin/ludzie?testowe=1&strona=3");
});

test("a row as the table shows it", () => {
  const view = personView(ROWS[0]!, NOW);
  assert.equal(view.name, "Marta Z.");
  assert.equal(view.initials, "MZ");
  assert.equal(view.lastActive, "teraz");
  assert.equal(view.device, "iPhone, 1.0.10");
  assert.equal(view.joined, "1 XII");
  assert.equal(view.planLabel, "Okres próbny");
  assert.equal(view.tag, null);

  const lena = personView(ROWS[3]!, NOW);
  assert.equal(lena.lastActive, "nie wiadomo");
  assert.equal(lena.device, "nie wiadomo");
  assert.equal(personView(ROWS[5]!, NOW).tag, "Moje");
});
