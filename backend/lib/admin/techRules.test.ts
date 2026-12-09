import assert from "node:assert/strict";
import test from "node:test";

import {
  alertLabel,
  hogQLTime,
  phonesLabel,
  readTechQuery,
  readTechRows,
  signInSteps,
  TECH_COLUMNS,
  techAlert,
  techHref,
  techIssues,
  techPush,
  techSince,
  techTotals,
  whenLabel,
  type TechRow,
} from "@/lib/admin/techRules";

const NOW = new Date("2026-12-09T10:00:00Z");

function row(facts: Partial<TechRow> = {}): TechRow {
  return {
    part: "issue",
    event: "sign_up_failed",
    kind: "google",
    code: "oauth_no_session",
    reason: "",
    os: "iOS",
    us: false,
    quick: 0,
    events: 1,
    people: 1,
    last: new Date("2026-12-08T12:00:00Z"),
    ...facts,
  };
}

test("the period comes from ?okres, 7 days by default, and the address leaves the default out", () => {
  assert.deepEqual(readTechQuery({}), { period: "7" });
  assert.deepEqual(readTechQuery({ okres: "1" }), { period: "1" });
  assert.deepEqual(readTechQuery({ okres: "28" }), { period: "28" });
  assert.deepEqual(readTechQuery({ okres: "365" }), { period: "7" });
  assert.equal(techHref({ period: "7" }), "/admin/technika");
  assert.equal(techHref({ period: "7" }, { period: "1" }), "/admin/technika?okres=1");
});

test("the period ends now and starts whole days before", () => {
  assert.equal(techSince(NOW, "1").toISOString(), "2026-12-08T10:00:00.000Z");
  assert.equal(techSince(NOW, "28").toISOString(), "2026-11-11T10:00:00.000Z");
  assert.equal(hogQLTime(new Date("2026-12-08T07:05:09.123Z")), "2026-12-08 07:05:09");
  assert.equal(whenLabel(new Date("2026-12-06T12:15:00Z")), "6 XII, 13:15");
  assert.equal(whenLabel(null), "");
});

test("rows are read by column name, in any order, with nulls as empty text", () => {
  const columns = ["events", "part", "event", "kind", "code", "reason", "os", "us", "quick", "people", "last"];
  const rows = readTechRows(columns, [
    [5, "issue", "sign_up_failed", "apple", "oauth_no_session", "browser_cancel", "iOS", 1, 5, 2, "2026-12-06T13:15:29.613000+01:00"],
    ["12", "step", "push_registered", "ok", "", "", "Android", 0, 0, 1, null],
    [3, "other", "sign_up_failed", null, "", null, null, 0, 0, 1, null],
  ]);
  assert.ok(rows);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    part: "issue",
    event: "sign_up_failed",
    kind: "apple",
    code: "oauth_no_session",
    reason: "browser_cancel",
    os: "iOS",
    us: true,
    quick: 5,
    events: 5,
    people: 2,
    last: new Date("2026-12-06T12:15:29.613Z"),
  });
  assert.equal(rows[1]!.events, 12);
  assert.equal(rows[1]!.last, null);
});

test("a missing column means the query and the code disagree", () => {
  assert.equal(readTechRows(TECH_COLUMNS.filter((name) => name !== "quick"), []), null);
  assert.deepEqual(readTechRows([...TECH_COLUMNS], []), []);
});

test("Google and Apple failures outside the USA are to check only when the window closed at once", () => {
  const issues = techIssues([
    row({ quick: 1, events: 1, people: 1 }),
    row({ kind: "apple", quick: 0, events: 2, people: 2, last: new Date("2026-12-08T13:00:00Z") }),
    row({ us: true, quick: 8, events: 8, people: 2, last: new Date("2026-12-08T14:00:00Z") }),
  ]);
  const abroad = issues.find((issue) => issue.toCheck > 0);
  const slow = issues.find((issue) => issue.what.startsWith("Apple"));
  const us = issues.find((issue) => issue.us);
  assert.equal(abroad!.what, "Google: okno zamknęło się bez konta");
  assert.equal(abroad!.where, "iPhone, poza USA");
  assert.equal(abroad!.toCheck, 1);
  assert.equal(slow!.what, "Apple: okno zamknęło się bez konta");
  assert.equal(slow!.toCheck, 0);
  assert.equal(us!.where, "iPhone, USA");
  assert.equal(us!.toCheck, 0);
});

test("from 1.0.11 the reason splits a sign-in line and keeps the 1.5 s rule", () => {
  const issues = techIssues([
    row({ quick: 1 }),
    row({ reason: "browser_cancel", quick: 1 }),
    row({ reason: "not_ready", quick: 0, events: 2 }),
  ]);
  assert.equal(issues.length, 3);
  assert.equal(new Set(issues.map((issue) => issue.key)).size, 3);
  const cancel = issues.find((issue) => issue.reason === "browser_cancel")!;
  assert.equal(cancel.what, "Google: okno zamknęło się bez konta");
  assert.equal(cancel.code, "oauth_no_session");
  assert.equal(cancel.toCheck, 1);
  assert.equal(issues.find((issue) => issue.reason === "not_ready")!.toCheck, 0);
  assert.equal(issues.find((issue) => issue.reason === "")!.toCheck, 1);
});

test("each failure gets its words, and only failures that do not depend on the person are to check", () => {
  const issues = techIssues([
    row({ kind: "email", code: "form_code_incorrect", os: "Android" }),
    row({ event: "forgot_password_failed", kind: "code", code: "privacy_only", us: true }),
    row({ event: "push_registered", kind: "token", code: "SERVICE_NOT_AVAILABLE", os: "Android", events: 2 }),
    row({ event: "ai_model_completed", kind: "failed", code: "", os: "", events: 3 }),
    row({ event: "ai_model_completed", kind: "fallback", code: "", os: "" }),
    row({ event: "ai_import_failed", kind: "screenshot", code: "ingest_failed" }),
    row({ event: "meal_proposal_failed", kind: "", code: "500" }),
    row({ event: "billing_purchase_failed", kind: "google", code: "E_UNKNOWN", os: "Android" }),
    row({ event: "billing_restore_failed", kind: "apple", code: "timeout" }),
    row({ event: "list_created", kind: "", code: "" }),
    row({ part: "step", event: "sign_up_failed", kind: "", code: "" }),
  ]);
  const byWhat = new Map(issues.map((issue) => [issue.what, issue]));
  assert.equal(issues.length, 9);
  assert.equal(byWhat.get("E-mail: zły kod z wiadomości")!.toCheck, 0);
  assert.equal(byWhat.get("Nowe hasło: nie udało się")!.where, "iPhone, krok kodu, USA");
  assert.equal(byWhat.get("Telefon nie zapisał się na powiadomienia")!.where, "Android, etap token");
  assert.equal(byWhat.get("Telefon nie zapisał się na powiadomienia")!.toCheck, 2);
  assert.equal(byWhat.get("Model AI nie odpowiedział")!.toCheck, 3);
  assert.equal(byWhat.get("Model AI nie odpowiedział")!.where, "serwer");
  assert.equal(byWhat.get("Zadziałał zapasowy model AI")!.toCheck, 0);
  assert.equal(byWhat.get("Lista z AI nie powstała")!.where, "iPhone, Ze zdjęcia");
  assert.equal(byWhat.get("Propozycja dań nie powstała")!.toCheck, 0);
  assert.equal(byWhat.get("Zakup Premium nie udał się")!.where, "Google Play, Android");
  assert.equal(byWhat.get("Zakup Premium nie udał się")!.toCheck, 1);
  assert.equal(byWhat.get("Przywracanie zakupu nie udało się")!.toCheck, 1);
});

test("lines to check come first, then the newest", () => {
  const issues = techIssues([
    row({ kind: "email", code: "form_code_incorrect", last: new Date("2026-12-09T09:00:00Z") }),
    row({ event: "ai_model_completed", kind: "failed", last: new Date("2026-12-01T09:00:00Z") }),
    row({ kind: "email", code: "form_identifier_not_found", last: new Date("2026-12-09T09:30:00Z") }),
  ]);
  assert.deepEqual(
    issues.map((issue) => issue.code),
    ["oauth_no_session", "form_identifier_not_found", "form_code_incorrect"],
  );
});

test("the totals add events by kind", () => {
  const totals = techTotals(
    techIssues([
      row({ quick: 1, events: 1 }),
      row({ us: true, events: 8, quick: 8 }),
      row({ event: "ai_model_completed", kind: "failed", events: 2 }),
      row({ event: "ai_model_completed", kind: "fallback", events: 4 }),
      row({ event: "push_registered", kind: "token", events: 1 }),
      row({ event: "billing_restore_failed", kind: "apple", events: 1 }),
    ]),
  );
  assert.deepEqual(totals, {
    toCheck: 5,
    signInFailed: 9,
    signInAbroad: 1,
    aiFailed: 2,
    pushFailed: 1,
    billingFailed: 1,
  });
});

test("the alert says what needs a look, in Polish plurals", () => {
  assert.equal(techAlert(techIssues([row({ quick: 0 }), row({ us: true, quick: 3 })])), null);

  const one = techAlert(techIssues([row({ quick: 1 })]));
  assert.deepEqual(one, { count: 1, text: "1 nieudane logowanie Google poza USA" });
  assert.equal(alertLabel(one!), "do sprawdzenia: 1");

  const many = techAlert(
    techIssues([
      row({ quick: 2, events: 2 }),
      row({ kind: "apple", quick: 1, os: "Android" }),
      row({ event: "push_registered", kind: "token", events: 5 }),
      row({ event: "ai_model_completed", kind: "failed", events: 1 }),
      row({ event: "billing_purchase_failed", kind: "apple", events: 2 }),
      row({ event: "billing_restore_failed", kind: "apple", events: 1 }),
    ]),
  );
  assert.deepEqual(many, {
    count: 12,
    text:
      "3 nieudane logowania Apple i Google poza USA, 5 nieudanych zapisów na powiadomienia, " +
      "1 nieudane wywołanie AI, 2 nieudane zakupy Premium, 1 nieudane przywrócenie zakupu",
  });
});

test("the steps before an account count people on each step, zero when missing", () => {
  const steps = signInSteps([
    row({ part: "step", event: "auth_screen_viewed", kind: "", code: "", people: 17, events: 74 }),
    row({ part: "step", event: "sign_up_started", kind: "", code: "", people: 13 }),
    row({ part: "step", event: "account_created", kind: "", code: "", people: 14 }),
    row({ part: "issue", event: "sign_up_failed", people: 8 }),
  ]);
  assert.deepEqual(
    steps.map((step) => [step.label, step.people]),
    [
      ["Ekran logowania", 17],
      ["Próba", 13],
      ["Nieudana", 0],
      ["Nowe konto", 14],
    ],
  );
});

test("notifications join the phones in the database with the registrations in PostHog", () => {
  const push = techPush(
    [
      { platform: "android", active: 10, turnedOff: 1 },
      { platform: "ios", active: 4, turnedOff: 0 },
      { platform: "", active: 1, turnedOff: 1 },
    ],
    [
      row({ part: "step", event: "push_registered", kind: "ok", os: "Android", people: 3, events: 12 }),
      row({ part: "step", event: "push_registered", kind: "ok", os: "iOS", people: 1, events: 4 }),
      row({ part: "step", event: "push_registered", kind: "failed", os: "iOS", people: 1, events: 2 }),
      row({ part: "step", event: "push_opened", kind: "", os: "Android", people: 1, events: 5 }),
      row({ part: "issue", event: "push_registered", kind: "token", events: 2 }),
    ],
  );
  assert.deepEqual(push, {
    active: { android: 10, ios: 4, other: 1 },
    turnedOff: 2,
    registered: { android: 3, ios: 1 },
    registerFailed: 2,
    opened: 5,
  });
  assert.equal(phonesLabel(push.active), "Android 10, iPhone 4, inne 1");
  assert.equal(phonesLabel({ android: 0, ios: 0 }), "brak");
});
