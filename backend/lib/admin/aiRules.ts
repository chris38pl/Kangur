/**
 * "AI": uses from AiProposalRun with their estimated cost, and Free homes near the end of their
 * AI. Pure rules for the page and the Przegląd card; tests in aiRules.test.ts. Counts only,
 * never what anyone typed. Calls that failed never reach the database, so they are not here.
 */

import { estimateAiCostUsd } from "@/lib/analytics/aiCost";

import { eventWhen } from "./eventRules";
import { householdPassesTagged, householdView, type HouseholdRow } from "./householdRules";
import {
  hrefWith,
  passesTagged,
  readChoice,
  readTaggedFilter,
  taggedParam,
  type SearchParamsRecord,
  type TaggedFilter,
} from "./listParams";
import {
  dayLong,
  dayRange,
  daysEndingYesterday,
  PERIODS,
  plural,
  type DayKey,
  type PeriodId,
} from "./overviewRules";
import { ADMIN_AI, INCLUDE_TAGGED_PARAM } from "./paths";

export const AI_SOURCES = ["text", "screenshot", "clipboard", "history", "meal"] as const;

/** Where the AI started, as the app names it: "Zdjęcie", "Schowek", "Z przepisu". */
export const AI_SOURCE_NAME: Record<string, string> = {
  text: "Z tekstu",
  screenshot: "Ze zdjęcia",
  clipboard: "Ze schowka",
  history: "Z historii",
  meal: "Z przepisu",
};

/** One AI use as features/admin/ai.ts reads it: its Warsaw day and token counts, no content. */
export type AiRunRow = {
  day: DayKey;
  source: string;
  status: string;
  model: string;
  userId: string;
  workspaceId: string;
  accountTag: string;
  /** With the meal step of a text run, when it had one. 0 for the local history merge. */
  inputTokens: number;
  outputTokens: number;
};

/** Złoty for one US dollar in the estimate. The page's footnote says it; update it now and then. */
export const PLN_PER_USD = 3.7;

/** The run's estimate in złoty: its tokens times lib/analytics/aiCost.ts rates for its model. */
export function runCostPln(run: Pick<AiRunRow, "model" | "inputTokens" | "outputTokens">): number {
  const usd = estimateAiCostUsd({
    model: run.model,
    promptTokens: run.inputTokens,
    completionTokens: run.outputTokens,
  });
  return (usd ?? 0) * PLN_PER_USD;
}

const MONEY = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "12,40 zł"; "poniżej 1 gr" for a fraction of a grosz; "0 zł" for nothing. */
export function formatPln(value: number): string {
  if (!(value > 0)) return "0 zł";
  if (value < 0.005) return "poniżej 1 gr";
  return `${MONEY.format(value)} zł`;
}

const PERCENT = new Intl.NumberFormat("pl-PL", { style: "percent", maximumFractionDigits: 0 });

/** "75%", or "brak" when there is nothing to divide. */
export function percentLabel(part: number, whole: number): string {
  return whole > 0 ? PERCENT.format(part / whole) : "brak";
}

/** `?okres=`: 28 days by default, the other two like Przegląd. */
export type AiQuery = { period: PeriodId; tagged: TaggedFilter };

export const DEFAULT_AI_PERIOD: PeriodId = "28";

export function readAiQuery(params: SearchParamsRecord): AiQuery {
  return {
    period: readChoice(params.okres, PERIODS, DEFAULT_AI_PERIOD),
    tagged: readTaggedFilter(params[INCLUDE_TAGGED_PARAM]),
  };
}

export function aiHref(query: AiQuery, changes: Partial<AiQuery> = {}): string {
  const next = { ...query, ...changes };
  return hrefWith(ADMIN_AI, {
    okres: next.period === DEFAULT_AI_PERIOD ? null : next.period,
    [INCLUDE_TAGGED_PARAM]: taggedParam(next.tagged),
  });
}

/** The period's days, oldest first. Like Przegląd it ends yesterday: today is not over. */
export function periodDays(today: DayKey, period: PeriodId): DayKey[] {
  return daysEndingYesterday(today, Number(period));
}

export type AiTotals = {
  uses: number;
  people: number;
  households: number;
  /** Proposals someone added to a list. */
  applied: number;
  costPln: number;
};

export function aiTotals(runs: readonly AiRunRow[]): AiTotals {
  return {
    uses: runs.length,
    people: new Set(runs.map((run) => run.userId)).size,
    households: new Set(runs.map((run) => run.workspaceId)).size,
    applied: runs.filter((run) => run.status === "applied").length,
    costPln: runs.reduce((sum, run) => sum + runCostPln(run), 0),
  };
}

export type AiLine = { key: string; label: string; totals: AiTotals };

/** A model's price, for the footnote: USD for a million tokens in and out. */
export type ModelPrice = { model: string; inputUsd: number; outputUsd: number };

export type AiReport = {
  /** "pon 7 XII" for one day, "11 XI do 8 XII" for more. */
  range: string;
  totals: AiTotals;
  /** Every source in the app's order, also the unused ones. */
  bySource: AiLine[];
  /** Newest first. */
  byDay: AiLine[];
  /** Models with tokens in the period; the local history merge costs nothing. */
  prices: ModelPrice[];
};

/** The page's numbers: runs of `days` from the accounts the switch allows. */
export function aiReport(
  runs: readonly AiRunRow[],
  days: readonly DayKey[],
  tagged: TaggedFilter,
): AiReport {
  const inPeriod = new Set(days);
  const counted = runs.filter((run) => inPeriod.has(run.day) && passesTagged(run.accountTag, tagged));
  const sources = [
    ...AI_SOURCES,
    ...new Set(counted.map((run) => run.source).filter((source) => !AI_SOURCE_NAME[source])),
  ];
  const models = [
    ...new Set(
      counted.filter((run) => run.inputTokens + run.outputTokens > 0).map((run) => run.model),
    ),
  ].sort();
  const first = days[0];
  const last = days[days.length - 1];

  return {
    range: !first || !last ? "" : first === last ? dayLong(first) : dayRange(first, last),
    totals: aiTotals(counted),
    bySource: sources.map((source) => ({
      key: source,
      label: AI_SOURCE_NAME[source] ?? "Inne",
      totals: aiTotals(counted.filter((run) => run.source === source)),
    })),
    byDay: [...days].reverse().map((day) => ({
      key: day,
      label: dayLong(day),
      totals: aiTotals(counted.filter((run) => run.day === day)),
    })),
    prices: models.map((model) => ({
      model,
      inputUsd: estimateAiCostUsd({ model, promptTokens: 1_000_000 }) ?? 0,
      outputUsd: estimateAiCostUsd({ model, completionTokens: 1_000_000 }) ?? 0,
    })),
  };
}

const USD = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The footnote under the numbers, with the prices and the rate in use. */
export function costFootnote(prices: readonly ModelPrice[]): string {
  const rates = prices
    .map(
      (price) =>
        `${price.model}: ${USD.format(price.inputUsd)} USD za milion tokenów na wejściu i ${USD.format(price.outputUsd)} USD na wyjściu`,
    )
    .join("; ");
  return [
    "Koszt to szacunek z tokenów zapisanych przy każdym użyciu",
    rates ? ` (${rates})` : "",
    `, po kursie ${MONEY.format(PLN_PER_USD)} zł za dolar. `,
    "Nieudane wywołania nie trafiają do bazy, więc ich tu nie ma.",
  ].join("");
}

/** How many uses may be left when a Free home shows up in "Darmowe AI się kończy". */
export const FREE_AI_WARNING = 2;

/** A home's lifetime Free AI count (AIUsage) and its newest AI use. */
export type FreeAiUsage = { workspaceId: string; used: number; lastAt: Date | null };

export type FreeAiHome = {
  id: string;
  name: string;
  memberNames: string;
  tags: string[];
  /** "9 z 10". */
  used: string;
  /** "Zostało 1 użycie", "Koniec darmowego AI". */
  left: string;
  done: boolean;
  /** "wczoraj 18:05", or "" when the runs are gone with their lists. */
  lastAi: string;
};

export type FreeAiSummary = {
  limit: number;
  freeHomes: number;
  /** Free homes that used AI at least once. */
  usedAny: number;
  homes: FreeAiHome[];
};

/** "Zostały 2 użycia", "Zostało 1 użycie", "Koniec darmowego AI". */
export function freeLeftLabel(left: number): string {
  if (left <= 0) return "Koniec darmowego AI";
  return `${plural(left, "Zostało", "Zostały", "Zostało")} ${left} ${plural(left, "użycie", "użycia", "użyć")}`;
}

/**
 * Free homes (plan from features/admin/households.ts) with `FREE_AI_WARNING` uses left or
 * fewer, the most used first. Premium, trial and manual homes have AI without a limit.
 */
export function freeAiSummary(
  households: readonly HouseholdRow[],
  usage: readonly FreeAiUsage[],
  limit: number,
  tagged: TaggedFilter,
  now: Date,
): FreeAiSummary {
  const byHome = new Map(usage.map((row) => [row.workspaceId, row]));
  const free = households.filter((row) => row.plan === "free" && householdPassesTagged(row, tagged));
  const used = (row: HouseholdRow) => byHome.get(row.id)?.used ?? 0;
  const lastAt = (row: HouseholdRow) => byHome.get(row.id)?.lastAt?.getTime() ?? -Infinity;
  const near = free
    .filter((row) => used(row) >= limit - FREE_AI_WARNING && used(row) > 0)
    .sort(
      (a, b) =>
        used(b) - used(a) || lastAt(b) - lastAt(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );

  return {
    limit,
    freeHomes: free.length,
    usedAny: free.filter((row) => used(row) > 0).length,
    homes: near.map((row) => {
      const view = householdView(row, now);
      const count = used(row);
      const last = byHome.get(row.id)?.lastAt ?? null;
      return {
        id: row.id,
        name: row.name,
        memberNames: view.memberNames,
        tags: view.tags,
        used: `${Math.min(count, limit)} z ${limit}`,
        left: freeLeftLabel(limit - count),
        done: count >= limit,
        lastAi: last ? eventWhen(last, now) : "",
      };
    }),
  };
}

/** "Free daje domowi 10 użyć AI, które się nie odnawiają. 12 z 30 domów Free już używało AI." */
export function freeAiNote(summary: FreeAiSummary): string {
  const { limit, usedAny, freeHomes } = summary;
  return [
    `Free daje domowi ${limit} ${plural(limit, "użycie", "użycia", "użyć")} AI,`,
    `${plural(limit, "które się nie odnawia", "które się nie odnawiają", "które się nie odnawiają")}.`,
    `${usedAny} z ${freeHomes} ${plural(freeHomes, "domu", "domów", "domów")} Free już`,
    `${plural(usedAny, "używał", "używały", "używało")} AI.`,
  ].join(" ");
}
