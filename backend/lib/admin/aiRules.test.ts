import assert from "node:assert/strict";
import test from "node:test";

import {
  aiHref,
  aiReport,
  aiTotals,
  costFootnote,
  formatPln,
  freeAiNote,
  freeAiSummary,
  freeLeftLabel,
  percentLabel,
  periodDays,
  PLN_PER_USD,
  readAiQuery,
  runCostPln,
  type AiRunRow,
} from "@/lib/admin/aiRules";
import type { HouseholdRow } from "@/lib/admin/householdRules";

const NOW = new Date("2026-12-09T10:00:00Z");

function run(facts: Partial<AiRunRow> = {}): AiRunRow {
  return {
    day: "2026-12-08",
    source: "text",
    status: "applied",
    model: "gpt-4.1-mini",
    userId: "ola",
    workspaceId: "dom1",
    accountTag: "regular",
    inputTokens: 1_000,
    outputTokens: 500,
    ...facts,
  };
}

function home(id: string, facts: Partial<HouseholdRow> = {}): HouseholdRow {
  return {
    id,
    name: `Dom ${id}`,
    createdAt: new Date("2026-10-01T10:00:00Z"),
    automatic: true,
    members: [
      {
        id: `${id}-p`,
        email: `${id}@example.com`,
        displayName: "Ola",
        lastNameInitial: "K",
        accountTag: "regular",
      },
    ],
    lists: 3,
    finishedShopping: 1,
    ai: 5,
    lastActiveAt: new Date("2026-12-08T10:00:00Z"),
    plan: "free",
    planEnds: null,
    ...facts,
  };
}

test("a run costs its tokens at the model's rates, in złoty", () => {
  // gpt-4.1-mini: 0.40 USD a million in, 1.60 USD a million out.
  const cost = runCostPln(run({ inputTokens: 1_000_000, outputTokens: 1_000_000 }));
  assert.ok(Math.abs(cost - 2 * PLN_PER_USD) < 1e-9);
  assert.equal(runCostPln(run({ model: "history-merge-v1", inputTokens: 0, outputTokens: 0 })), 0);
});

test("money and shares read the Polish way", () => {
  assert.equal(formatPln(12.4), "12,40 zł");
  assert.equal(formatPln(0.03), "0,03 zł");
  assert.equal(formatPln(0.004), "poniżej 1 gr");
  assert.equal(formatPln(0), "0 zł");
  assert.equal(percentLabel(3, 4), "75%");
  assert.equal(percentLabel(0, 0), "brak");
});

test("the address picks the period and accounts; 28 days by default", () => {
  assert.deepEqual(readAiQuery({}), { period: "28", tagged: "hide" });
  assert.deepEqual(readAiQuery({ okres: "1", testowe: "1" }), { period: "1", tagged: "show" });
  assert.deepEqual(readAiQuery({ okres: "365" }), { period: "28", tagged: "hide" });
  assert.equal(aiHref(readAiQuery({}), { period: "7" }), "/admin/ai?okres=7");
  assert.equal(aiHref(readAiQuery({ okres: "7", testowe: "tylko" }), { period: "28" }), "/admin/ai?testowe=tylko");
});

test("a period ends yesterday, like Przegląd", () => {
  assert.deepEqual(periodDays("2026-12-09", "1"), ["2026-12-08"]);
  const week = periodDays("2026-12-09", "7");
  assert.equal(week.length, 7);
  assert.equal(week[0], "2026-12-02");
  assert.equal(week[6], "2026-12-08");
});

test("totals count uses, different people and homes, and proposals added to a list", () => {
  const totals = aiTotals([
    run(),
    run({ userId: "tomek", status: "abandoned" }),
    run({ workspaceId: "dom2", status: "proposed" }),
  ]);
  assert.equal(totals.uses, 3);
  assert.equal(totals.people, 2);
  assert.equal(totals.households, 2);
  assert.equal(totals.applied, 1);
  assert.ok(totals.costPln > 0);
});

test("the report keeps the period and the accounts, every source, and the newest day first", () => {
  const days = periodDays("2026-12-09", "7");
  const report = aiReport(
    [
      run(),
      run({ day: "2026-12-07", source: "screenshot" }),
      run({ day: "2026-12-01", source: "meal" }),
      run({ day: "2026-12-08", accountTag: "test" }),
      run({ day: "2026-12-09" }),
      run({ day: "2026-12-06", source: "history", model: "history-merge-v1", inputTokens: 0, outputTokens: 0 }),
    ],
    days,
    "hide",
  );
  assert.equal(report.totals.uses, 3, "the day before the period, today and the test account stay out");
  assert.equal(report.range, "2 do 8 XII");
  assert.deepEqual(
    report.bySource.map((line) => [line.label, line.totals.uses]),
    [
      ["Z tekstu", 1],
      ["Ze zdjęcia", 1],
      ["Ze schowka", 0],
      ["Z historii", 1],
      ["Z przepisu", 0],
    ],
  );
  assert.equal(report.byDay[0]?.key, "2026-12-08");
  assert.equal(report.byDay[0]?.label, "wt 8 XII");
  assert.equal(report.byDay.length, 7);
  assert.deepEqual(
    report.prices.map((price) => [price.model, price.inputUsd, price.outputUsd]),
    [["gpt-4.1-mini", 0.4, 1.6]],
    "the local history merge has no price",
  );

  const yesterday = aiReport([run()], periodDays("2026-12-09", "1"), "hide");
  assert.equal(yesterday.range, "wt 8 XII");
  assert.equal(aiReport([run({ accountTag: "own" })], days, "only").totals.uses, 1);
});

test("an unknown source still counts, as Inne", () => {
  const report = aiReport([run({ source: "voice" })], periodDays("2026-12-09", "1"), "hide");
  assert.equal(report.bySource.at(-1)?.label, "Inne");
  assert.equal(report.totals.uses, 1);
});

test("the footnote names the prices and the rate, and says failed calls are missing", () => {
  assert.equal(
    costFootnote([{ model: "gpt-4.1-mini", inputUsd: 0.4, outputUsd: 1.6 }]),
    "Koszt to szacunek z tokenów zapisanych przy każdym użyciu (gpt-4.1-mini: 0,40 USD za milion tokenów na wejściu i 1,60 USD na wyjściu), po kursie 3,70 zł za dolar. Nieudane wywołania nie trafiają do bazy, więc ich tu nie ma.",
  );
  assert.match(costFootnote([]), /^Koszt to szacunek z tokenów zapisanych przy każdym użyciu, po kursie/);
});

test("what is left of Free AI, in Polish", () => {
  assert.equal(freeLeftLabel(2), "Zostały 2 użycia");
  assert.equal(freeLeftLabel(1), "Zostało 1 użycie");
  assert.equal(freeLeftLabel(5), "Zostało 5 użyć");
  assert.equal(freeLeftLabel(0), "Koniec darmowego AI");
  assert.equal(freeLeftLabel(-3), "Koniec darmowego AI");
});

test("Free homes near the end of their AI, the most used first; paid homes never", () => {
  const tester = home("t", {
    members: [{ ...home("t").members[0]!, accountTag: "test" }],
  });
  const summary = freeAiSummary(
    [home("a"), home("b"), home("c"), home("d"), home("p", { plan: "premium" }), tester],
    [
      { workspaceId: "a", used: 8, lastAt: new Date("2026-12-08T17:05:00Z") },
      { workspaceId: "b", used: 12, lastAt: new Date("2026-12-01T10:00:00Z") },
      { workspaceId: "c", used: 3, lastAt: new Date("2026-12-02T10:00:00Z") },
      { workspaceId: "p", used: 40, lastAt: null },
      { workspaceId: "t", used: 10, lastAt: null },
    ],
    10,
    "hide",
    NOW,
  );
  assert.equal(summary.freeHomes, 4);
  assert.equal(summary.usedAny, 3);
  assert.deepEqual(
    summary.homes.map((row) => [row.id, row.used, row.left, row.done, row.lastAi]),
    [
      ["b", "10 z 10", "Koniec darmowego AI", true, "1 XII, 11:00"],
      ["a", "8 z 10", "Zostały 2 użycia", false, "wczoraj 18:05"],
    ],
  );
  assert.equal(summary.homes[0]?.memberNames, "Ola K.");
  assert.equal(
    freeAiNote(summary),
    "Free daje domowi 10 użyć AI, które się nie odnawiają. 3 z 4 domów Free już używały AI.",
  );

  const withTests = freeAiSummary([tester], [{ workspaceId: "t", used: 10, lastAt: null }], 10, "only", NOW);
  assert.deepEqual(withTests.homes.map((row) => [row.id, row.tags, row.lastAi]), [["t", ["Test"], ""]]);
});
