/**
 * Admin panel "Przegląd": the five numbers, their periods, the chart and its sentence,
 * all from daily counts. Days are Warsaw calendar days. Pure: no database, tests in
 * overviewRules.test.ts.
 */

export const METRICS = [
  "newAccounts",
  "activePeople",
  "newLists",
  "aiUses",
  "finishedShopping",
] as const;

export type MetricId = (typeof METRICS)[number];

export const METRIC_LABEL: Record<MetricId, string> = {
  newAccounts: "Nowe konta",
  activePeople: "Aktywne osoby",
  newLists: "Nowe listy",
  aiUses: "Użycia AI",
  finishedShopping: "Zakończone zakupy",
};

export const PERIODS = ["1", "7", "28"] as const;
export type PeriodId = (typeof PERIODS)[number];

export const PERIOD_LABEL: Record<PeriodId, string> = {
  "1": "Wczoraj",
  "7": "7 dni",
  "28": "28 dni",
};

/** Bars on the chart. */
export const CHART_DAYS = 28;
/** Days the page reads: the chart and the 28 days before it, to compare 28 with 28. */
export const SERIES_DAYS = 2 * CHART_DAYS;

/** A Warsaw calendar day as "2026-12-07". */
export type DayKey = string;

export type UniquePeople = {
  /** Different people in the last 7 days, and in the 7 days before them. */
  last7: number;
  prev7: number;
  /** The same for 28 days. */
  last28: number;
  prev28: number;
};

export type OverviewSeries = {
  /** SERIES_DAYS days, oldest first. The last one is yesterday: today is not over. */
  days: DayKey[];
  /** One count per day, in the order of `days`. */
  series: Record<MetricId, number[]>;
  /** "Aktywne osoby" over 7 and 28 days counts each person once, not once a day. */
  uniquePeople: UniquePeople;
};

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : sum(values) / values.length;

const periodLength = (period: PeriodId): number => Number(period);

export type PeriodValue = {
  value: number;
  /** Against the comparison: the 7 days before for "Wczoraj", the previous period otherwise. */
  delta: number;
};

/** The big number on a tab and how it changed. */
export function periodValue(
  data: OverviewSeries,
  metric: MetricId,
  period: PeriodId,
): PeriodValue {
  const s = data.series[metric];
  const n = s.length;
  if (period === "1") {
    const value = s[n - 1] ?? 0;
    return { value, delta: value - mean(s.slice(n - 8, n - 1)) };
  }
  if (metric === "activePeople") {
    const u = data.uniquePeople;
    return period === "7"
      ? { value: u.last7, delta: u.last7 - u.prev7 }
      : { value: u.last28, delta: u.last28 - u.prev28 };
  }
  const length = periodLength(period);
  const value = sum(s.slice(n - length));
  return { value, delta: value - sum(s.slice(n - 2 * length, n - length)) };
}

/** One decimal at most, with a comma: 1,9. */
export function formatNumber(value: number): string {
  return String(Math.round(value * 10) / 10).replace(".", ",");
}

export type Trend = "up" | "down" | "flat";

/** "+3", "−0,6" (a minus sign, not a dash) or "bez zmian". */
export function formatDelta(delta: number): { text: string; trend: Trend } {
  const rounded = Math.round(delta * 10) / 10;
  if (rounded === 0) return { text: "bez zmian", trend: "flat" };
  const sign = rounded > 0 ? "+" : "−";
  return {
    text: sign + formatNumber(Math.abs(rounded)),
    trend: rounded > 0 ? "up" : "down",
  };
}

export type ChartBar = {
  day: DayKey;
  value: number;
  /** Mean of this day and the 6 before it. */
  average: number;
  /** Inside the chosen period: drawn darker. */
  selected: boolean;
};

/** The last CHART_DAYS days. The average uses the days before the chart too. */
export function chartBars(
  data: OverviewSeries,
  metric: MetricId,
  period: PeriodId,
): ChartBar[] {
  const s = data.series[metric];
  const n = s.length;
  const from = Math.max(0, n - CHART_DAYS);
  const selectedFrom = n - periodLength(period);
  const bars: ChartBar[] = [];
  for (let i = from; i < n; i += 1) {
    bars.push({
      day: data.days[i] ?? "",
      value: s[i] ?? 0,
      average: mean(s.slice(Math.max(0, i - 6), i + 1)),
      selected: i >= selectedFrom,
    });
  }
  return bars;
}

const NICE_STEPS = [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10];

/** The top of the axis: a round number at or above `max` whose half is a whole number. */
export function niceMax(max: number): number {
  if (!(max > 2)) return 2;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  for (const step of NICE_STEPS) {
    const candidate = Math.round(step * magnitude * 10) / 10;
    if (candidate >= max && Number.isInteger(candidate / 2)) return candidate;
  }
  return 10 * magnitude;
}

/** Polish plural: 1 osoba, 2 osoby, 5 osób, 22 osoby. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const tens = n % 100;
  const ones = n % 10;
  return ones >= 2 && ones <= 4 && (tens < 10 || tens >= 20) ? few : many;
}

type Phrases = {
  zero: string;
  record: (value: number) => string;
  week: (value: number, before: number) => string;
};

const PHRASES: Record<MetricId, Phrases> = {
  newAccounts: {
    zero: "Przez 28 dni nie przybyło nowych kont.",
    record: (v) =>
      `Wczoraj ${v} ${plural(v, "nowe konto", "nowe konta", "nowych kont")}, najwięcej w 28 dniach.`,
    week: (v, b) =>
      `W ostatnich 7 dniach ${v} ${plural(v, "nowe konto", "nowe konta", "nowych kont")}, tydzień wcześniej ${b}.`,
  },
  activePeople: {
    zero: "Przez 28 dni nikt nie używał aplikacji.",
    record: (v) =>
      `Wczoraj ${v} ${plural(v, "osoba", "osoby", "osób")} w aplikacji, najwięcej w 28 dniach.`,
    week: (v, b) =>
      `W ostatnich 7 dniach ${v} ${plural(v, "osoba", "osoby", "osób")} w aplikacji, tydzień wcześniej ${b}.`,
  },
  newLists: {
    zero: "Przez 28 dni nie powstała żadna lista.",
    record: (v) =>
      `Wczoraj ${v} ${plural(v, "nowa lista", "nowe listy", "nowych list")}, najwięcej w 28 dniach.`,
    week: (v, b) =>
      `W ostatnich 7 dniach ${v} ${plural(v, "nowa lista", "nowe listy", "nowych list")}, tydzień wcześniej ${b}.`,
  },
  aiUses: {
    zero: "Przez 28 dni nikt nie użył AI.",
    record: (v) => `Wczoraj AI użyte ${v} ${plural(v, "raz", "razy", "razy")}, najwięcej w 28 dniach.`,
    week: (v, b) =>
      `AI użyte ${v} ${plural(v, "raz", "razy", "razy")} w 7 dniach, tydzień wcześniej ${b}.`,
  },
  finishedShopping: {
    zero: "Przez 28 dni nikt nie zakończył zakupów.",
    record: (v) =>
      `Wczoraj zakupy zakończone ${v} ${plural(v, "raz", "razy", "razy")}, najwięcej w 28 dniach.`,
    week: (v, b) =>
      `Zakupy zakończone ${v} ${plural(v, "raz", "razy", "razy")} w 7 dniach, tydzień wcześniej ${b}.`,
  },
};

/**
 * The chart's title says what the chart shows: a record yesterday, else the last week
 * against the week before. Does not depend on the chosen period.
 */
export function finding(data: OverviewSeries, metric: MetricId): string {
  const phrases = PHRASES[metric];
  const s = data.series[metric];
  const chart = s.slice(-CHART_DAYS);
  if (chart.every((value) => value === 0)) return phrases.zero;

  const yesterday = chart[chart.length - 1] ?? 0;
  const before = chart.slice(0, -1);
  if (yesterday >= 2 && before.every((value) => value < yesterday)) {
    return phrases.record(yesterday);
  }

  if (metric === "activePeople") {
    return phrases.week(data.uniquePeople.last7, data.uniquePeople.prev7);
  }
  const n = s.length;
  return phrases.week(sum(s.slice(n - 7)), sum(s.slice(n - 14, n - 7)));
}

const ROMAN_MONTHS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const WEEKDAYS = ["niedz", "pon", "wt", "śr", "czw", "pt", "sob"];

function splitDay(day: DayKey): { year: number; month: number; date: number } {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return { year, month, date };
}

/** "7 XII". */
export function dayShort(day: DayKey): string {
  const { month, date } = splitDay(day);
  return `${date} ${ROMAN_MONTHS[month - 1] ?? ""}`;
}

/** "pon 7 XII". */
export function dayLong(day: DayKey): string {
  const { year, month, date } = splitDay(day);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()];
  return `${weekday} ${dayShort(day)}`;
}

/** "1 do 7 XII" in one month, "28 XI do 4 XII" across two. */
export function dayRange(first: DayKey, last: DayKey): string {
  const a = splitDay(first);
  const b = splitDay(last);
  const start = a.month === b.month && a.year === b.year ? String(a.date) : dayShort(first);
  return `${start} do ${dayShort(last)}`;
}

/** The line under "Przegląd": what the numbers cover and what they are compared with. */
export function periodSentence(days: readonly DayKey[], period: PeriodId): string {
  const last = days[days.length - 1] ?? "";
  if (period === "1") return `Wczoraj, ${dayLong(last)}, wobec średniej z 7 dni przed nim.`;
  const first = days[days.length - periodLength(period)] ?? last;
  return `Od ${dayRange(first, last)} wobec ${period} dni wcześniej.`;
}

/** Days before `day`, counted on the calendar: safe across the clock change. */
export function addDays(day: DayKey, count: number): DayKey {
  const { year, month, date } = splitDay(day);
  return new Date(Date.UTC(year, month - 1, date + count)).toISOString().slice(0, 10);
}

/** `count` days that end the day before `today`, oldest first. */
export function daysEndingYesterday(today: DayKey, count: number): DayKey[] {
  const days: DayKey[] = [];
  for (let i = count; i >= 1; i -= 1) days.push(addDays(today, -i));
  return days;
}

const WARSAW_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const WARSAW_TIME = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw",
  hour: "numeric",
  minute: "2-digit",
});

/** The Warsaw calendar day of an instant. */
export function warsawDay(at: Date): DayKey {
  return WARSAW_DAY.format(at);
}

/** "8:12" in Warsaw. */
export function warsawTime(at: Date): string {
  return WARSAW_TIME.format(at);
}

/** "Stan na wt 8 XII, 8:12." for the tables, where the account switch is in sight. */
export function stateTime(now: Date): string {
  return `Stan na ${dayLong(warsawDay(now))}, ${warsawTime(now)}.`;
}

/** "Stan na wt 8 XII, 8:12, bez kont testowych i Twoich." */
export function stateSentence(now: Date, includeTagged: boolean): string {
  const scope = includeTagged ? "z kontami testowymi i Twoimi" : "bez kont testowych i Twoich";
  return `Stan na ${dayLong(warsawDay(now))}, ${warsawTime(now)}, ${scope}.`;
}
