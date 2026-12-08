import assert from "node:assert/strict";
import test from "node:test";

import {
  addDays,
  chartBars,
  dayLong,
  dayRange,
  daysEndingYesterday,
  finding,
  formatDelta,
  METRICS,
  niceMax,
  periodSentence,
  periodValue,
  plural,
  SERIES_DAYS,
  stateSentence,
  warsawDay,
  type MetricId,
  type OverviewSeries,
} from "@/lib/admin/overviewRules";

const DAYS = daysEndingYesterday("2026-12-08", SERIES_DAYS);

function data(
  overrides: Partial<Record<MetricId, number[]>> = {},
  uniquePeople = { last7: 0, prev7: 0, last28: 0, prev28: 0 },
): OverviewSeries {
  const series = Object.fromEntries(
    METRICS.map((metric) => [metric, overrides[metric] ?? new Array(SERIES_DAYS).fill(0)]),
  ) as Record<MetricId, number[]>;
  return { days: DAYS, series, uniquePeople };
}

/** SERIES_DAYS values: `tail` at the end, `fill` before it. */
function series(tail: number[], fill = 0): number[] {
  return [...new Array(SERIES_DAYS - tail.length).fill(fill), ...tail];
}

test("days end yesterday, oldest first, across the month and the clock change", () => {
  assert.equal(DAYS.length, 56);
  assert.equal(DAYS[55], "2026-12-07");
  assert.equal(DAYS[0], "2026-10-13");
  assert.equal(addDays("2026-10-25", 1), "2026-10-26");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});

test("Warsaw day of an instant, not the UTC one", () => {
  assert.equal(warsawDay(new Date("2026-12-07T23:30:00Z")), "2026-12-08");
  assert.equal(warsawDay(new Date("2026-07-07T21:59:00Z")), "2026-07-07");
  assert.equal(warsawDay(new Date("2026-07-07T22:00:00Z")), "2026-07-08");
});

test("yesterday against the mean of the 7 days before it", () => {
  const d = data({ newLists: series([1, 2, 3, 4, 5, 6, 7, 9]) });
  assert.deepEqual(periodValue(d, "newLists", "1"), { value: 9, delta: 5 });
});

test("7 and 28 days are sums against the period before", () => {
  const d = data({ aiUses: series([...new Array(7).fill(1), ...new Array(7).fill(2)], 0) });
  assert.deepEqual(periodValue(d, "aiUses", "7"), { value: 14, delta: 7 });
  assert.deepEqual(periodValue(d, "aiUses", "28"), { value: 21, delta: 21 });
});

test("active people over 7 and 28 days count each person once", () => {
  const d = data({ activePeople: series([3, 3, 3, 3, 3, 3, 3]) }, {
    last7: 5,
    prev7: 6,
    last28: 9,
    prev28: 4,
  });
  assert.deepEqual(periodValue(d, "activePeople", "7"), { value: 5, delta: -1 });
  assert.deepEqual(periodValue(d, "activePeople", "28"), { value: 9, delta: 5 });
  assert.equal(periodValue(d, "activePeople", "1").value, 3);
});

test("delta text: sign, decimal comma, minus sign and no change", () => {
  assert.deepEqual(formatDelta(1.94), { text: "+1,9", trend: "up" });
  assert.deepEqual(formatDelta(-3), { text: "−3", trend: "down" });
  assert.deepEqual(formatDelta(0.04), { text: "bez zmian", trend: "flat" });
  assert.ok(!formatDelta(-3).text.includes("-"), "a minus sign, not a hyphen");
});

test("chart: 28 bars, the chosen period darker, the average uses earlier days", () => {
  const d = data({ newAccounts: series([7, 0, 0, 0, 0, 0, 0, 0], 0) });
  const bars = chartBars(d, "newAccounts", "7");
  assert.equal(bars.length, 28);
  assert.equal(bars[27]!.day, "2026-12-07");
  assert.equal(bars.filter((bar) => bar.selected).length, 7);
  assert.equal(bars[20]!.selected, false);
  assert.equal(bars[20]!.value, 7);
  assert.equal(bars[21]!.average, 1, "7 is still inside the 7-day window");
  assert.equal(bars[27]!.average, 0);
  assert.equal(chartBars(d, "newAccounts", "1").filter((bar) => bar.selected).length, 1);
  assert.equal(chartBars(d, "newAccounts", "28").every((bar) => bar.selected), true);
});

test("axis top is round and its half is a whole number", () => {
  assert.equal(niceMax(0), 2);
  assert.equal(niceMax(1.5), 2);
  assert.equal(niceMax(3), 4);
  assert.equal(niceMax(5), 6);
  assert.equal(niceMax(7), 8);
  assert.equal(niceMax(11), 12);
  assert.equal(niceMax(25), 30);
  assert.equal(niceMax(130), 160);
  for (const max of [2.2, 9, 13, 17, 21, 33, 47, 99, 101, 999]) {
    const top = niceMax(max);
    assert.ok(top >= max && Number.isInteger(top / 2), `${max} -> ${top}`);
  }
});

test("Polish plurals", () => {
  const people = (n: number) => `${n} ${plural(n, "osoba", "osoby", "osób")}`;
  assert.equal(people(1), "1 osoba");
  assert.equal(people(3), "3 osoby");
  assert.equal(people(5), "5 osób");
  assert.equal(people(12), "12 osób");
  assert.equal(people(22), "22 osoby");
  assert.equal(people(0), "0 osób");
});

test("finding: nothing, a record yesterday, or the week against the week before", () => {
  assert.equal(finding(data(), "finishedShopping"), "Przez 28 dni nikt nie zakończył zakupów.");

  const record = data({ activePeople: series([4, 5, 11], 3) });
  assert.equal(
    finding(record, "activePeople"),
    "Wczoraj 11 osób w aplikacji, najwięcej w 28 dniach.",
  );

  const tie = data({ newLists: series([5, 1, 5], 1) });
  assert.equal(
    finding(tie, "newLists"),
    "W ostatnich 7 dniach 15 nowych list, tydzień wcześniej 7.",
  );

  const people = data({ activePeople: series([2, 2], 3) }, {
    last7: 2,
    prev7: 4,
    last28: 5,
    prev28: 5,
  });
  assert.equal(
    finding(people, "activePeople"),
    "W ostatnich 7 dniach 2 osoby w aplikacji, tydzień wcześniej 4.",
  );

  const ai = data({ aiUses: series([1, 0, 0, 0, 0, 0, 0, 0]) });
  assert.equal(finding(ai, "aiUses"), "AI użyte 0 razy w 7 dniach, tydzień wcześniej 1.");
});

test("findings and sentences use no dashes", () => {
  const busy = data(
    Object.fromEntries(METRICS.map((metric) => [metric, series([1, 4, 2, 9, 3])])),
    { last7: 7, prev7: 3, last28: 9, prev28: 2 },
  );
  for (const metric of METRICS) {
    assert.doesNotMatch(finding(busy, metric), /[–—]/);
  }
});

test("period sentences and dates", () => {
  assert.equal(dayLong("2026-12-07"), "pon 7 XII");
  assert.equal(dayRange("2026-12-01", "2026-12-07"), "1 do 7 XII");
  assert.equal(dayRange("2026-11-10", "2026-12-07"), "10 XI do 7 XII");
  assert.equal(periodSentence(DAYS, "1"), "Wczoraj, pon 7 XII, wobec średniej z 7 dni przed nim.");
  assert.equal(periodSentence(DAYS, "7"), "Od 1 do 7 XII wobec 7 dni wcześniej.");
  assert.equal(periodSentence(DAYS, "28"), "Od 10 XI do 7 XII wobec 28 dni wcześniej.");
});

test("state sentence in Warsaw time", () => {
  const at = new Date("2026-12-08T07:12:00Z");
  assert.equal(stateSentence(at, false), "Stan na wt 8 XII, 8:12, bez kont testowych i Twoich.");
  assert.equal(stateSentence(at, true), "Stan na wt 8 XII, 8:12, z kontami testowymi i Twoimi.");
});
