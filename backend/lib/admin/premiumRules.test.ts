import assert from "node:assert/strict";
import test from "node:test";

import { warsawDay, warsawTime } from "./overviewRules";
import {
  addMonths,
  canRevoke,
  cleanNote,
  grantEndsAt,
  grantNowInForce,
  grantRefusal,
  premiumHistory,
  premiumPanel,
  readAccountTag,
  readGrantTerm,
  tagChangeSentence,
  termEndSentences,
  warsawDayStart,
  type GrantRecord,
  type PersonRef,
} from "./premiumRules";

const NOW = new Date("2026-12-08T19:15:00.000Z");
const ADMIN: PersonRef = { id: "admin", email: "admin@example.com", displayName: "Ola", lastNameInitial: "K" };
const BUYER: PersonRef = { id: "b1", email: "jan@example.com", displayName: "Jan", lastNameInitial: null };

function grant(overrides: Partial<GrantRecord> = {}): GrantRecord {
  return {
    id: "g1",
    createdAt: new Date("2026-12-03T09:00:00.000Z"),
    endsAt: null,
    note: null,
    revokedAt: null,
    grantedBy: ADMIN,
    grantedByName: null,
    revokedBy: null,
    ...overrides,
  };
}

test("terms come only from the three choices", () => {
  assert.equal(readGrantTerm("1"), "1");
  assert.equal(readGrantTerm("bez"), "bez");
  assert.equal(readGrantTerm("12"), null);
  assert.equal(readGrantTerm(undefined), null);
});

test("adding months keeps the date, or takes the month's last day", () => {
  assert.equal(addMonths("2026-12-08", 1), "2027-01-08");
  assert.equal(addMonths("2026-12-08", 3), "2027-03-08");
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(addMonths("2028-01-31", 1), "2028-02-29");
  assert.equal(addMonths("2026-11-30", 3), "2027-02-28");
});

test("a Warsaw day starts at its own midnight, in winter and in summer", () => {
  assert.equal(warsawDayStart("2026-12-08").toISOString(), "2026-12-07T23:00:00.000Z");
  assert.equal(warsawDayStart("2027-07-01").toISOString(), "2027-06-30T22:00:00.000Z");
  assert.equal(warsawDayStart("2027-03-28").toISOString(), "2027-03-27T23:00:00.000Z");
});

test("a one-month grant lasts to the end of the same date next month", () => {
  const end = grantEndsAt("1", NOW);
  assert.ok(end);
  assert.equal(warsawDay(end), "2027-01-08");
  assert.equal(warsawTime(end), "23:59");
  assert.equal(warsawDay(new Date(end.getTime() + 1)), "2027-01-09");
});

test("a three-month grant ends across the clock change in Warsaw time", () => {
  const end = grantEndsAt("3", new Date("2027-01-28T10:00:00.000Z"));
  assert.ok(end);
  assert.equal(end.toISOString(), "2027-04-28T21:59:59.999Z");
});

test("a grant without an end has none", () => {
  assert.equal(grantEndsAt("bez", NOW), null);
});

test("each term says when Premium would end", () => {
  assert.deepEqual(termEndSentences(NOW), {
    "1": "Premium do 8 I 2027.",
    "3": "Premium do 8 III 2027.",
    bez: "Premium bez końca.",
  });
});

test("notes are one line, 200 characters at most, and empty means none", () => {
  assert.equal(cleanNote("  Za opinie\n o 1.0.11  "), "Za opinie o 1.0.11");
  assert.equal(cleanNote("   "), null);
  assert.equal(cleanNote(42), null);
  assert.equal(cleanNote("x".repeat(250))?.length, 200);
});

test("a household gets manual Premium only without Premium of its own", () => {
  assert.equal(grantRefusal("free", false), null);
  assert.equal(grantRefusal("manual", false), null);
  assert.equal(grantRefusal("manual", true), "already");
  assert.equal(grantRefusal("premium", true), "already");
  // In force on paper, but the app gives no Premium: granting again repairs it.
  assert.equal(grantRefusal("free", true), null);
  assert.equal(grantRefusal("premium", false), "store");
  assert.equal(grantRefusal("trial", false), "store");
  assert.equal(grantRefusal("sandbox", false), "store");
});

test("revoking needs a grant in force or a manual subscription", () => {
  assert.equal(canRevoke("free", false), false);
  assert.equal(canRevoke("manual", false), true);
  assert.equal(canRevoke("premium", true), true);
});

test("the grant in force is the newest one not taken back and not over", () => {
  const old = grant({ id: "old", createdAt: new Date("2026-10-01T10:00:00.000Z"), revokedAt: new Date("2026-10-02T10:00:00.000Z") });
  const over = grant({ id: "over", createdAt: new Date("2026-11-01T10:00:00.000Z"), endsAt: new Date("2026-12-01T10:00:00.000Z") });
  const live = grant({ id: "live" });
  assert.equal(grantNowInForce([old, over, live], NOW)?.id, "live");
  assert.equal(grantNowInForce([old, over], NOW), null);
});

test("the Premium card offers the form to a household on Free", () => {
  assert.deepEqual(premiumPanel({ name: "Dom", plan: "free", planEnds: null, grants: [] }, NOW), { kind: "form" });
});

test("the Premium card says who gave Premium by hand, and when it ends", () => {
  const panel = premiumPanel(
    { name: "Dom Nowaków", plan: "manual", planEnds: null, grants: [grant({ note: "za opinie" })] },
    NOW,
  );
  assert.deepEqual(panel, {
    kind: "manual",
    title: "Dom Nowaków ma Premium bez końca.",
    detail: "Przyznane 3 XII, Ola K. Notatka: za opinie.",
  });
});

test("a grant written before the panel says so", () => {
  const panel = premiumPanel(
    { name: "Dom", plan: "manual", planEnds: null, grants: [grant({ grantedBy: null })] },
    NOW,
  );
  assert.equal(panel.kind === "manual" && panel.detail, "Przyznane 3 XII, przed panelem.");
});

test("a grant written in SQL by a named helper shows that name", () => {
  const byName = grant({ grantedBy: null, grantedByName: "Claude Code" });
  const panel = premiumPanel({ name: "Dom", plan: "manual", planEnds: null, grants: [byName] }, NOW);
  assert.equal(panel.kind === "manual" && panel.detail, "Przyznane 3 XII, Claude Code.");

  const [entry] = premiumHistory({ createdAt: NOW, creator: null, grants: [byName], purchases: [] }, NOW).filter(
    (row) => row.key === "grant:g1",
  );
  assert.equal(entry?.who, "Claude Code");
  assert.equal(entry?.whoId, null);
  assert.equal(entry?.note, "Wpisane przed panelem");

  // A panel account wins over a name, and a blank name counts as none.
  const both = grant({ grantedByName: "Claude Code" });
  const mine = premiumHistory({ createdAt: NOW, creator: null, grants: [both], purchases: [] }, NOW).find(
    (row) => row.key === "grant:g1",
  );
  assert.equal(mine?.who, "Ola K.");
  const blank = premiumPanel(
    { name: "Dom", plan: "manual", planEnds: null, grants: [grant({ grantedBy: null, grantedByName: "  " })] },
    NOW,
  );
  assert.equal(blank.kind === "manual" && blank.detail, "Przyznane 3 XII, przed panelem.");
});

test("a store purchase turns the form off and says why", () => {
  const panel = premiumPanel(
    { name: "Dom", plan: "trial", planEnds: new Date("2026-12-29T10:00:00.000Z"), grants: [] },
    NOW,
  );
  assert.deepEqual(panel, {
    kind: "store",
    text: "Dom ma Premium ze sklepu: okres próbny do 29 XII. Ręczne przyznasz, gdy tamto się skończy.",
  });
});

test("a grant the app no longer sees says so and offers the form", () => {
  const panel = premiumPanel({ name: "Dom", plan: "free", planEnds: null, grants: [grant()] }, NOW);
  assert.deepEqual(panel, {
    kind: "form",
    text: "Ręczne Premium bez końca nie działa w aplikacji, bo subskrypcja domu wygasła. Przyznaj je jeszcze raz. Przyznane 3 XII, Ola K.",
  });
});

test("a grant behind a store purchase waits for it to end", () => {
  const panel = premiumPanel({ name: "Dom", plan: "premium", planEnds: null, grants: [grant()] }, NOW);
  assert.equal(panel.kind, "waiting");
});

test("history lists grants, ends, purchases and the start, newest first", () => {
  const history = premiumHistory(
    {
      createdAt: new Date("2026-11-28T20:02:00.000Z"),
      creator: BUYER,
      grants: [
        grant({ id: "a", revokedAt: new Date("2026-12-05T10:00:00.000Z"), revokedBy: ADMIN, note: "test" }),
        grant({
          id: "b",
          createdAt: new Date("2026-12-06T10:00:00.000Z"),
          endsAt: new Date("2026-12-07T22:59:59.999Z"),
        }),
      ],
      purchases: [
        {
          id: "p",
          createdAt: new Date("2026-12-01T10:00:00.000Z"),
          provider: "apple",
          productId: "PREMIUM_MONTHLY",
          status: "expired",
          expiresAt: new Date("2026-12-02T10:00:00.000Z"),
          test: true,
          buyer: BUYER,
        },
        {
          id: "q",
          createdAt: new Date("2026-12-01T11:00:00.000Z"),
          provider: "stripe",
          productId: "PREMIUM_MONTHLY",
          status: "pending",
          expiresAt: null,
          test: false,
          buyer: BUYER,
        },
      ],
    },
    NOW,
  );
  assert.deepEqual(
    history.map((entry) => [entry.what, entry.note, entry.who]),
    [
      ["Ręczne Premium skończyło się", "", ""],
      ["Ręczne Premium, do 7 XII", "", "Ola K."],
      ["Ręczne Premium odebrane", "", "Ola K."],
      ["Ręczne Premium, bez końca", "Notatka: test", "Ola K."],
      ["Zakup Premium", "App Store, miesięczne, wygasło 2 XII, Sandbox", "Jan"],
      ["Dom założony", "", "Jan"],
    ],
  );
});

test("account tags come only from the four choices", () => {
  assert.equal(readAccountTag("store_review"), "store_review");
  assert.equal(readAccountTag("ADMIN"), null);
});

test("a tag change says when and who", () => {
  assert.equal(tagChangeSentence(null, null, NOW), "");
  assert.equal(tagChangeSentence(new Date("2026-12-08T10:00:00.000Z"), ADMIN, NOW), "Zmienione 8 XII, Ola K.");
});
