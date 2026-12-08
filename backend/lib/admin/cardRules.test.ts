import assert from "node:assert/strict";
import test from "node:test";

import {
  activeDaysNote,
  afterAccount,
  householdChips,
  householdHref,
  householdStart,
  invitationsLabel,
  personChips,
  personHref,
  personJourney,
  planLine,
  roleLabel,
  type PersonFacts,
  type PersonHome,
} from "./cardRules";

const NOW = new Date("2026-12-08T19:15:00.000Z");

function person(overrides: Partial<PersonFacts> = {}): PersonFacts {
  return {
    id: "p1",
    email: "ania@example.com",
    displayName: "Ania",
    lastNameInitial: "B",
    accountTag: "regular",
    accountTagSetAt: null,
    accountTagSetBy: null,
    admin: false,
    locale: "pl-PL",
    createdAt: new Date("2026-11-28T20:00:00.000Z"),
    lastActiveAt: new Date("2026-12-07T17:31:00.000Z"),
    platform: "android",
    version: "1.0.10",
    firstPlatform: "android",
    lists: 7,
    items: 64,
    ai: 2,
    finishedShopping: 4,
    invitesSent: 0,
    activeDays: 5,
    activityDataSince: "2026-12-08",
    firstList: null,
    firstAi: null,
    firstShopping: null,
    ...overrides,
  };
}

function home(overrides: Partial<PersonHome> = {}): PersonHome {
  return {
    id: "h1",
    name: "Dom Bieleckich",
    role: "owner",
    joinedAt: new Date("2026-11-28T20:00:00.000Z"),
    createdAt: new Date("2026-11-28T20:00:00.000Z"),
    members: 1,
    lists: 7,
    plan: "free",
    planEnds: null,
    ...overrides,
  };
}

test("card links carry the id", () => {
  assert.equal(personHref("abc"), "/admin/ludzie/abc");
  assert.equal(householdHref("xyz"), "/admin/domy/xyz");
});

test("the household roles use the app's names", () => {
  assert.equal(roleLabel("owner"), "Właściciel");
  assert.equal(roleLabel("admin"), "Admin");
  assert.equal(roleLabel("member"), "Członek");
});

test("time after sign-up reads in minutes, hours, then days", () => {
  assert.equal(afterAccount(20_000), "od razu po założeniu konta");
  assert.equal(afterAccount(3 * 60_000), "3 min po założeniu konta");
  assert.equal(afterAccount(5 * 3_600_000), "5 godz. po założeniu konta");
  assert.equal(afterAccount(4 * 86_400_000), "4 dni po założeniu konta");
});

test("the chips say phone, account age, last use and language", () => {
  assert.deepEqual(
    personChips(person(), NOW).map((chip) => chip.text),
    ["Android, 1.0.10", "Konto od 28 XI", "Ostatnio wczoraj 18:31", "Język polski"],
  );
  assert.ok(personChips(person({ admin: true }), NOW).some((chip) => chip.text === "Dostęp do panelu"));
});

test("a new account has only the first step", () => {
  const journey = personJourney(person(), [home()], NOW);
  assert.deepEqual(
    journey.steps.map((step) => [step.label, step.done]),
    [
      ["Konto", true],
      ["Pierwsza lista", false],
      ["Pierwsze użycie AI", false],
      ["Pierwsze zakończone zakupy", false],
      ["Domownik", false],
      ["Premium", false],
    ],
  );
  assert.equal(journey.steps[0]?.detail, "28 XI, Android");
  assert.equal(journey.steps[4]?.detail, "Jeszcze nie. Bez wysłanych zaproszeń.");
  assert.equal(
    journey.summary,
    "Brakuje pierwszej listy, użycia AI, zakończonych zakupów, domownika i Premium.",
  );
});

test("each step done says when and what, in counts", () => {
  const journey = personJourney(
    person({
      firstList: { at: new Date("2026-11-28T20:03:00.000Z"), items: 6 },
      firstAi: { at: new Date("2026-12-01T19:40:00.000Z"), source: "text", items: 8, status: "applied" },
      firstShopping: { at: new Date("2026-12-03T18:12:00.000Z"), bought: 9, total: 9 },
      invitesSent: 2,
    }),
    [home({ members: 1 })],
    NOW,
  );
  assert.deepEqual(
    journey.steps.map((step) => step.detail),
    [
      "28 XI, Android",
      "28 XI, 3 min po założeniu konta, 6 produktów",
      "1 XII, AI z tekstu, 8 produktów, przyjęte",
      "3 XII, 9 z 9 kupione",
      "Jeszcze nie. Wysłane zaproszenia: 2.",
      "Jeszcze nie.",
    ],
  );
  assert.equal(journey.summary, "Brakuje domownika i Premium.");
});

test("a shared home and Premium complete the steps", () => {
  const journey = personJourney(
    person({
      firstList: { at: new Date("2026-11-28T20:03:00.000Z"), items: 6 },
      firstAi: { at: new Date("2026-12-01T19:40:00.000Z"), source: "meal", items: null, status: null },
      firstShopping: { at: new Date("2026-12-03T18:12:00.000Z"), bought: 3, total: 4 },
    }),
    [
      home({ id: "a", name: "Dom", members: 1 }),
      home({ id: "b", name: "Dom i ogród", members: 3, plan: "manual" }),
    ],
    NOW,
  );
  assert.equal(journey.steps[2]?.detail, "1 XII, AI z przepisu");
  assert.equal(journey.steps[4]?.detail, "Dom i ogród: 3 osoby");
  assert.equal(journey.steps[5]?.detail, "Ręczne Premium w domu Dom i ogród");
  assert.equal(journey.summary, "Wszystkie kroki zrobione.");
});

test("one missing step needs no list", () => {
  const journey = personJourney(
    person({
      firstList: { at: new Date("2026-11-28T20:03:00.000Z"), items: 1 },
      firstAi: { at: new Date("2026-12-01T19:40:00.000Z"), source: "text", items: 1, status: "applied" },
      firstShopping: { at: new Date("2026-12-03T18:12:00.000Z"), bought: 1, total: 1 },
    }),
    [home({ members: 2 })],
    NOW,
  );
  assert.equal(journey.summary, "Brakuje Premium.");
});

test("days of use say since when they count while that is recent", () => {
  assert.equal(activeDaysNote("2026-12-08", NOW), "Dni z aplikacją liczą się od 8 XII.");
  assert.equal(activeDaysNote("2026-10-01", NOW), "");
  assert.match(activeDaysNote(null, NOW), /od pierwszego wejścia/);
});

test("invitations read as counts", () => {
  assert.equal(invitationsLabel({ sent: 0, accepted: 0, waiting: 0 }), "Brak");
  assert.equal(invitationsLabel({ sent: 1, accepted: 1, waiting: 0 }), "1 wysłane, 1 przyjęte");
  assert.equal(invitationsLabel({ sent: 5, accepted: 0, waiting: 2 }), "5 wysłanych, 2 czekają");
});

test("the plan line says the plan and its end", () => {
  assert.equal(planLine("manual", null, NOW), "Ręczne Premium, bez końca");
  assert.equal(planLine("trial", new Date("2026-12-29T10:00:00.000Z"), NOW), "Okres próbny, do 29 XII");
  assert.equal(planLine("free", null, NOW), "Free");
});

test("a household card shows people, last use and plan", () => {
  const chips = householdChips(
    {
      id: "h1",
      name: "Dom",
      createdAt: new Date("2026-11-28T20:00:00.000Z"),
      automatic: true,
      creator: null,
      members: [],
      lists: 0,
      items: 0,
      finishedShopping: 0,
      ai: 0,
      lastActiveAt: new Date("2026-12-08T10:40:00.000Z"),
      invitations: { sent: 0, accepted: 0, waiting: 0 },
      plan: "manual",
      planEnds: null,
    },
    NOW,
  );
  assert.deepEqual(
    chips.map((chip) => chip.text),
    ["0 osób", "Ostatnio dziś 11:40", "Ręczne Premium, bez końca"],
  );
});

test("the home made at sign-up says so", () => {
  const createdAt = new Date("2026-11-28T20:00:00.000Z");
  assert.equal(householdStart({ createdAt, automatic: true }, NOW), "28 XI, przy zakładaniu konta");
  assert.equal(householdStart({ createdAt, automatic: false }, NOW), "28 XI");
});
