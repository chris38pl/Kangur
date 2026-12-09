import assert from "node:assert/strict";
import test from "node:test";

import {
  ADMIN_NOTE_MAX_LENGTH,
  cleanAdminNote,
  feedbackDevice,
  feedbackHref,
  feedbackOrder,
  feedbackScopeCounts,
  feedbackView,
  newFeedbackLabel,
  passesFeedbackQuery,
  readFeedbackQuery,
  readFeedbackStatus,
  safeAttachmentUrl,
  type FeedbackRow,
} from "@/lib/admin/feedbackRules";

const NOW = new Date("2026-12-09T10:00:00Z");

function feedback(facts: Partial<FeedbackRow> = {}): FeedbackRow {
  return {
    id: "fb1",
    type: "BUG",
    status: "NEW",
    title: "  Lista znika po powrocie  ",
    description: "Wracam z koszyka i lista jest pusta.\nPo chwili wraca.",
    language: "pl",
    attachmentUrl: null,
    adminNote: null,
    appVersion: "1.0.10",
    buildNumber: "52",
    platform: "ios",
    deviceModel: "iPhone 16 Pro Max",
    osVersion: "27.2.1",
    createdAt: new Date("2026-12-09T07:30:00Z"),
    person: {
      id: "ola",
      email: "ola.k@example.com",
      displayName: "Ola",
      lastNameInitial: "K",
      accountTag: "regular",
    },
    household: { id: "dom1", name: "Dom Oli" },
    ...facts,
  };
}

test("the list shows open feedback from ordinary accounts by default", () => {
  const query = readFeedbackQuery({});
  assert.deepEqual(query, { scope: "otwarte", kind: null, tagged: "hide", page: 1 });
  assert.equal(passesFeedbackQuery(feedback(), query), true);
  assert.equal(passesFeedbackQuery(feedback({ status: "IN_PROGRESS" }), query), true);
  assert.equal(passesFeedbackQuery(feedback({ status: "DONE" }), query), false);
  assert.equal(passesFeedbackQuery(feedback({ status: "RELEASED" }), query), false);
  const tester = feedback({ person: { ...feedback().person, accountTag: "test" } });
  assert.equal(passesFeedbackQuery(tester, query), false);
});

test("the address picks the status, the kind and test accounts; nonsense falls back", () => {
  const query = readFeedbackQuery({ stan: "zamkniete", rodzaj: "pomysl", testowe: "1", strona: "2" });
  assert.deepEqual(query, { scope: "zamkniete", kind: "pomysl", tagged: "show", page: 2 });
  assert.equal(passesFeedbackQuery(feedback({ status: "DONE" }), query), false, "a bug is not an idea");
  assert.equal(
    passesFeedbackQuery(feedback({ status: "RELEASED", type: "FEATURE_REQUEST" }), query),
    true,
  );
  assert.deepEqual(readFeedbackQuery({ stan: "kosz", rodzaj: "skarga" }), {
    scope: "otwarte",
    kind: null,
    tagged: "hide",
    page: 1,
  });
  const fresh = readFeedbackQuery({ stan: "nowe" });
  assert.equal(passesFeedbackQuery(feedback({ status: "TRIAGED" }), fresh), false);
  assert.equal(passesFeedbackQuery(feedback({ status: "DONE" }), readFeedbackQuery({ stan: "wszystkie" })), true);
});

test("links keep the filters, leave out defaults and start a new filter at page 1", () => {
  const query = readFeedbackQuery({ stan: "nowe", testowe: "tylko", strona: "3" });
  assert.equal(feedbackHref(query, { kind: "blad" }), "/admin/zgloszenia?stan=nowe&rodzaj=blad&testowe=tylko");
  assert.equal(feedbackHref(query, { scope: "otwarte", tagged: "hide" }), "/admin/zgloszenia");
  assert.equal(feedbackHref(query, { page: 4 }), "/admin/zgloszenia?stan=nowe&testowe=tylko&strona=4");
});

test("newest first, the id breaks ties", () => {
  const older = feedback({ id: "a", createdAt: new Date("2026-12-01T10:00:00Z") });
  const newer = feedback({ id: "b", createdAt: new Date("2026-12-08T10:00:00Z") });
  const twin = feedback({ id: "c", createdAt: new Date("2026-12-08T10:00:00Z") });
  assert.deepEqual(
    [older, twin, newer].sort(feedbackOrder).map((row) => row.id),
    ["b", "c", "a"],
  );
});

test("the menu says how many are new in Polish", () => {
  assert.equal(newFeedbackLabel(1), "1 nowe");
  assert.equal(newFeedbackLabel(3), "3 nowe");
  assert.equal(newFeedbackLabel(5), "5 nowych");
  assert.equal(newFeedbackLabel(22), "22 nowe");
});

test("the device line says what the app sent, and only that", () => {
  assert.equal(feedbackDevice(feedback()), "iOS 27.2.1, iPhone 16 Pro Max, Kangur 1.0.10 (52)");
  assert.equal(
    feedbackDevice(feedback({ platform: "android", osVersion: "15", deviceModel: "Pixel 9", buildNumber: null })),
    "Android 15, Pixel 9, Kangur 1.0.10",
  );
  assert.equal(
    feedbackDevice(feedback({ platform: null, osVersion: null, deviceModel: null, appVersion: null })),
    "",
  );
});

test("only UploadThing screenshots open from the panel", () => {
  assert.equal(safeAttachmentUrl("https://abc123.ufs.sh/f/key1"), "https://abc123.ufs.sh/f/key1");
  assert.equal(safeAttachmentUrl("https://utfs.io/f/key1"), "https://utfs.io/f/key1");
  assert.equal(safeAttachmentUrl("http://abc123.ufs.sh/f/key1"), null, "not https");
  assert.equal(safeAttachmentUrl("https://example.com/f/key1"), null, "another host");
  assert.equal(safeAttachmentUrl("https://ufs.sh.example.com/f/key1"), null, "a look-alike host");
  assert.equal(safeAttachmentUrl("javascript:alert(1)"), null);
  assert.equal(safeAttachmentUrl("not a link"), null);
  assert.equal(safeAttachmentUrl(null), null);
});

test("a feedback row reads as a card: trimmed title, person, household, when and device", () => {
  const view = feedbackView(
    feedback({ attachmentUrl: "https://abc123.ufs.sh/f/key1", adminNote: "Sprawdzić w 1.0.11" }),
    NOW,
  );
  assert.equal(view.title, "Lista znika po powrocie");
  assert.equal(view.typeLabel, "Błąd");
  assert.equal(view.statusLabel, "Nowe");
  assert.equal(view.who, "Ola K.");
  assert.equal(view.whoId, "ola");
  assert.equal(view.initials, "OK");
  assert.equal(view.tag, null);
  assert.deepEqual(view.household, { id: "dom1", name: "Dom Oli" });
  assert.equal(view.when, "dziś 8:30");
  assert.equal(view.language, "język polski");
  assert.equal(view.attachmentUrl, "https://abc123.ufs.sh/f/key1");
  assert.equal(view.adminNote, "Sprawdzić w 1.0.11");

  const idea = feedbackView(
    feedback({ type: "FEATURE_REQUEST", status: "RELEASED", person: { ...feedback().person, accountTag: "own" } }),
    NOW,
  );
  assert.equal(idea.typeLabel, "Pomysł");
  assert.equal(idea.statusLabel, "Wydane");
  assert.equal(idea.tag, "Moje");
  assert.equal(idea.adminNote, "");
});

test("the status form takes one of the five statuses only", () => {
  assert.equal(readFeedbackStatus("TRIAGED"), "TRIAGED");
  assert.equal(readFeedbackStatus("RELEASED"), "RELEASED");
  assert.equal(readFeedbackStatus("triaged"), null);
  assert.equal(readFeedbackStatus("DELETED"), null);
  assert.equal(readFeedbackStatus(undefined), null);
});

test("the note is trimmed, cut to the app's limit, and empty means none", () => {
  assert.equal(cleanAdminNote("  Poprawione w 1.0.11  "), "Poprawione w 1.0.11");
  assert.equal(cleanAdminNote("   "), null);
  assert.equal(cleanAdminNote(undefined), null);
  const long = cleanAdminNote("ż".repeat(ADMIN_NOTE_MAX_LENGTH + 10));
  assert.equal([...(long ?? "")].length, ADMIN_NOTE_MAX_LENGTH);
});

test("each status chip counts what it would show, with the kind and accounts kept", () => {
  const tester = { ...feedback().person, accountTag: "test" };
  const rows = [
    feedback({ id: "a" }),
    feedback({ id: "b", status: "IN_PROGRESS" }),
    feedback({ id: "c", status: "DONE" }),
    feedback({ id: "d", type: "FEATURE_REQUEST" }),
    feedback({ id: "e", person: tester }),
  ];
  assert.deepEqual(feedbackScopeCounts(rows, { kind: null, tagged: "hide" }), {
    otwarte: 3,
    nowe: 2,
    zamkniete: 1,
    wszystkie: 4,
  });
  assert.deepEqual(feedbackScopeCounts(rows, { kind: "blad", tagged: "only" }), {
    otwarte: 1,
    nowe: 1,
    zamkniete: 0,
    wszystkie: 1,
  });
});
