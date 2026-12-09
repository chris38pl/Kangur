import assert from "node:assert/strict";
import test from "node:test";

import {
  describeEvent,
  durationLabel,
  eventsHref,
  eventView,
  eventWhen,
  jsonTime,
  readEventCursor,
  readEventsQuery,
  writeEventCursor,
  type EventRow,
  type EventType,
} from "@/lib/admin/eventRules";

const NOW = new Date("2026-12-08T09:00:00Z");

function event(type: EventType, data: Record<string, unknown>, facts: Partial<EventRow> = {}): EventRow {
  return {
    key: `${type}:row1`,
    at: new Date("2026-12-08T07:05:00Z"),
    atText: "2026-12-08T07:05:00.123456",
    type,
    actor: {
      id: "kasia",
      email: "kasia.n@example.com",
      displayName: "Kasia",
      lastNameInitial: "N",
      accountTag: "regular",
    },
    household: "Dom Nowaków",
    data,
    ...facts,
  };
}

const says = (type: EventType, data: Record<string, unknown>) => describeEvent(event(type, data), NOW);

test("accounts and homes", () => {
  assert.deepEqual(says("account_created", { platform: "ios", locale: "pl" }), {
    label: "Nowe konto",
    detail: "iPhone, język polski",
  });
  assert.deepEqual(says("account_created", { platform: null, locale: "uk" }), {
    label: "Nowe konto",
    detail: "Język ukraiński",
  });
  assert.deepEqual(says("household_created", { members: 1 }), {
    label: "Nowy dom",
    detail: "Dom ma 1 osobę",
  });
  assert.deepEqual(
    says("member_joined", {
      members: 2,
      via: "link",
      inviterEmail: "tomek.n@example.com",
      inviterDisplayName: "Tomek",
      inviterLastNameInitial: "N",
    }),
    { label: "Dołączenie do domu", detail: "Zaproszenie: Tomek N. (link), dom ma 2 osoby" },
  );
  assert.deepEqual(says("member_joined", { members: 5 }), {
    label: "Dołączenie do domu",
    detail: "Dom ma 5 osób",
  });
  assert.equal(says("invitation_created", { via: "link", status: "accepted" }).detail, "Link, przyjęte");
  assert.equal(
    says("invitation_created", { via: "email", status: "pending", expiresAt: "2026-12-01T10:00:00" })
      .detail,
    "E-mail, wygasło",
  );
  assert.equal(
    says("invitation_created", { via: "email", status: "pending", expiresAt: "2026-12-20T10:00:00" })
      .detail,
    "E-mail, czeka na przyjęcie",
  );
});

test("lists and AI: counts only", () => {
  assert.deepEqual(says("list_created", { items: 11, first: true, aiSource: "screenshot" }), {
    label: "Pierwsza lista",
    detail: "11 produktów, AI ze zdjęcia",
  });
  assert.deepEqual(says("list_created", { items: 3, first: false, deleted: true }), {
    label: "Nowa lista",
    detail: "3 produkty, usunięta",
  });
  assert.deepEqual(says("carry_over", { items: 1, createdNew: true }), {
    label: "Braki na nową listę",
    detail: "1 produkt",
  });
  assert.equal(says("carry_over", { items: 4, createdNew: false }).label, "Braki dopisane do listy");
  assert.deepEqual(says("ai_run", { source: "text", status: "applied", items: 9 }), {
    label: "AI z tekstu",
    detail: "9 produktów, przyjęte",
  });
  assert.deepEqual(says("ai_run", { source: "history", status: "abandoned", items: null }), {
    label: "AI z historii",
    detail: "Odrzucone",
  });
  assert.equal(says("ai_run", { source: "meal", status: "proposed", items: 6 }).label, "AI z przepisu");
  assert.equal(says("ai_run", { source: "clipboard", status: "proposed", items: 6 }).detail, "6 produktów, bez decyzji");
});

test("shopping", () => {
  assert.deepEqual(says("shopping_started", { items: 14 }), {
    label: "Początek zakupów",
    detail: "14 produktów na liście",
  });
  assert.deepEqual(says("shopping_finished", { bought: 12, total: 14, minutes: 23 }), {
    label: "Koniec zakupów",
    detail: "12 z 14 kupione, 23 min",
  });
  assert.equal(durationLabel(0), "poniżej minuty");
  assert.equal(durationLabel(65), "1 godz. 5 min");
  assert.equal(durationLabel(120), "2 godz.");
  assert.equal(durationLabel(3000), "ponad dobę");
});

test("Premium: store, period, end, Sandbox, manual grants", () => {
  assert.deepEqual(
    says("purchase", {
      provider: "apple",
      status: "trialing",
      productId: "PREMIUM_MONTHLY",
      expiresAt: "2026-12-29T10:00:00",
      test: false,
    }),
    { label: "Okres próbny", detail: "App Store, miesięczne, do 29 XII" },
  );
  assert.deepEqual(
    says("purchase", {
      provider: "apple",
      status: "active",
      productId: "PREMIUM_YEARLY",
      expiresAt: "2026-11-12T10:00:00.5",
      test: true,
    }),
    { label: "Zakup Premium", detail: "App Store, roczne, wygasło 12 XI, Sandbox" },
  );
  assert.equal(
    says("purchase", { provider: "google", status: "cancelled", expiresAt: "2027-01-06T10:00:00" }).detail,
    "Google Play, do 6 I 2027, bez odnowienia",
  );
  assert.deepEqual(says("grant_created", { endsAt: null, note: "  Za   opinie  " }), {
    label: "Ręczne Premium",
    detail: "Bez końca, „Za opinie”",
  });
  assert.equal(says("grant_created", { endsAt: "2027-03-01T00:00:00", note: null }).detail, "Do 1 III 2027");
  assert.deepEqual(says("grant_revoked", {}), { label: "Ręczne Premium odebrane", detail: "" });
});

test("when: today, yesterday, older, another year", () => {
  assert.equal(eventWhen(new Date("2026-12-08T07:05:00Z"), NOW), "dziś 8:05");
  assert.equal(eventWhen(new Date("2026-12-07T22:02:00Z"), NOW), "wczoraj 23:02");
  assert.equal(eventWhen(new Date("2026-12-03T13:10:00Z"), NOW), "3 XII, 14:10");
  assert.equal(eventWhen(new Date("2025-12-03T13:10:00Z"), NOW), "3 XII 2025, 14:10");
});

test("a row as the table shows it", () => {
  const view = eventView(event("ai_run", { source: "text", status: "applied", items: 3 }), NOW);
  assert.equal(view.who, "Kasia N.");
  assert.equal(view.initials, "KN");
  assert.equal(view.kind, "ai");
  assert.equal(view.when, "dziś 8:05");
  assert.equal(view.household, "Dom Nowaków");
  assert.equal(view.tag, null);

  const grant = eventView(event("grant_created", { endsAt: null }, { actor: null, household: null }), NOW);
  assert.equal(grant.who, "");
  assert.equal(grant.household, "");
  assert.equal(grant.kind, "premium");

  // A grant written in SQL with a name shows the name, without a card link.
  const named = eventView(event("grant_created", { endsAt: null, by: "Claude Code" }, { actor: null }), NOW);
  assert.equal(named.who, "Claude Code");
  assert.equal(named.whoId, null);
  assert.equal(named.initials, "CC");
  // Only grants read the name; a person always wins.
  assert.equal(eventView(event("ai_run", { by: "Claude Code" }, { actor: null }), NOW).who, "");
  assert.equal(eventView(event("grant_created", { by: "Claude Code" }), NOW).who, "Kasia N.");
});

test("database times in JSON are UTC", () => {
  assert.equal(jsonTime("2026-12-08T07:05:00")?.toISOString(), "2026-12-08T07:05:00.000Z");
  assert.equal(jsonTime("2026-12-08T07:05:00.123456")?.toISOString(), "2026-12-08T07:05:00.123Z");
  assert.equal(jsonTime("2026-12-08T07:05:00.5")?.toISOString(), "2026-12-08T07:05:00.500Z");
  assert.equal(jsonTime("8 XII"), null);
  assert.equal(jsonTime(null), null);
});

test("the Starsze link carries the exact time and key", () => {
  const cursor = { atText: "2026-12-08T07:05:00.123456", key: "ai:ck1abc" };
  assert.deepEqual(readEventCursor(writeEventCursor(cursor)), cursor);
  assert.deepEqual(readEventCursor("2026-12-08T07:05:00_ai:ck1"), {
    atText: "2026-12-08T07:05:00",
    key: "ai:ck1",
  });
  assert.equal(readEventCursor("2026-12-08 07:05:00_ai:ck1"), null);
  assert.equal(readEventCursor("2026-12-08T07:05:00_ai:ck1'; DROP"), null);
  assert.equal(readEventCursor(undefined), null);
});

test("activity query from the address and links back to it", () => {
  const read = readEventsQuery({ rodzaj: "ai", testowe: "1", przed: "2026-12-08T07:05:00_ai:ck1" });
  assert.deepEqual(read, {
    kind: "ai",
    tagged: "show",
    before: { atText: "2026-12-08T07:05:00", key: "ai:ck1" },
    person: null,
    household: null,
  });
  assert.deepEqual(readEventsQuery({ rodzaj: "wszystko" }), {
    kind: null,
    tagged: "hide",
    before: null,
    person: null,
    household: null,
  });
  // A new filter starts from the newest; the older page keeps the filters.
  assert.equal(eventsHref(read, { kind: "lista" }), "/admin/aktywnosc?rodzaj=lista&testowe=1");
  assert.equal(
    eventsHref(read, { before: { atText: "2026-12-07T10:00:00.5", key: "list:ck2" } }),
    "/admin/aktywnosc?rodzaj=ai&testowe=1&przed=2026-12-07T10%3A00%3A00.5_list%3Ack2",
  );
});

test("activity of one person or one household, from a card", () => {
  const person = readEventsQuery({ osoba: "cm0abc_12-x", rodzaj: "zakupy" });
  assert.equal(person.person, "cm0abc_12-x");
  assert.equal(eventsHref(person), "/admin/aktywnosc?rodzaj=zakupy&osoba=cm0abc_12-x");
  assert.equal(
    eventsHref(person, { person: null }),
    "/admin/aktywnosc?rodzaj=zakupy",
  );
  assert.equal(readEventsQuery({ dom: "ws1" }).household, "ws1");
  // Anything that is not an id is ignored.
  assert.equal(readEventsQuery({ osoba: "x' OR 1=1" }).person, null);
  assert.equal(readEventsQuery({ dom: "a".repeat(65) }).household, null);
});
