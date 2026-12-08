/**
 * The "Domy" table: filters, order and what each row says. Pure: no database, tests in
 * householdRules.test.ts.
 */

import {
  alphabetical,
  byKeys,
  countBy,
  hrefWith,
  largerFirst,
  matchesQuery,
  newerFirst,
  PAGE_SIZE,
  pageOf,
  readChoice,
  readPage,
  readQuery,
  readTaggedFilter,
  taggedParam,
  type Page,
  type SearchParamsRecord,
  type TaggedFilter,
} from "./listParams";
import { plural } from "./overviewRules";
import { ADMIN_HOUSEHOLDS, INCLUDE_TAGGED_PARAM } from "./paths";
import {
  dateLabel,
  PLAN_LABEL,
  PLAN_PARAM,
  PLAN_RANK,
  planEndLabel,
  readPlanParam,
  type PlanKind,
} from "./planRules";
import { accountTagLabel, lastSeenLabel, personName } from "./presenceRules";

export type HouseholdMember = {
  id: string;
  email: string;
  displayName: string | null;
  lastNameInitial: string | null;
  accountTag: string;
};

export type HouseholdRow = {
  id: string;
  name: string;
  createdAt: Date;
  /** The home every account gets at sign-up: the first one its creator made. */
  automatic: boolean;
  /** The first to join first. */
  members: HouseholdMember[];
  lists: number;
  /** Shopping ended with "Zakończ zakupy". */
  finishedShopping: number;
  ai: number;
  /** The newest list, product, shopping or AI action in this home. */
  lastActiveAt: Date | null;
  plan: PlanKind;
  /** End of the store period or of a manual grant; null when none. */
  planEnds: Date | null;
};

export const HOUSEHOLD_SORTS = [
  "ostatnio",
  "osoby",
  "listy",
  "zakupy",
  "ai",
  "plan",
  "nowe",
  "nazwa",
] as const;
export type HouseholdSort = (typeof HOUSEHOLD_SORTS)[number];

export type HouseholdQuery = {
  q: string;
  sort: HouseholdSort;
  /** Only homes with 2 or more people. */
  shared: boolean;
  plan: PlanKind | null;
  tagged: TaggedFilter;
  page: number;
};

export function readHouseholdQuery(params: SearchParamsRecord): HouseholdQuery {
  return {
    q: readQuery(params.q),
    sort: readChoice(params.sort, HOUSEHOLD_SORTS, "ostatnio"),
    shared: readChoice(params.wspolne, ["1"], "") === "1",
    plan: readPlanParam(params.plan),
    tagged: readTaggedFilter(params[INCLUDE_TAGGED_PARAM]),
    page: readPage(params.strona),
  };
}

export function householdsHref(
  query: HouseholdQuery,
  changes: Partial<HouseholdQuery> = {},
): string {
  const next: HouseholdQuery = { ...query, page: 1, ...changes };
  return hrefWith(ADMIN_HOUSEHOLDS, {
    q: next.q,
    sort: next.sort === "ostatnio" ? null : next.sort,
    wspolne: next.shared ? "1" : null,
    plan: next.plan ? PLAN_PARAM[next.plan] : null,
    [INCLUDE_TAGGED_PARAM]: taggedParam(next.tagged),
    strona: next.page > 1 ? next.page : null,
  });
}

/**
 * A home counts as the customers' when someone ordinary is in it. The default hides homes
 * of only test accounts and the owner's own; "only" shows homes with any tagged person.
 */
export function householdPassesTagged(row: HouseholdRow, filter: TaggedFilter): boolean {
  if (filter === "show") return true;
  const tags = row.members.map((member) => member.accountTag);
  if (filter === "only") return tags.some((tag) => tag !== "regular");
  return tags.some((tag) => tag === "regular");
}

const byId = (a: HouseholdRow, b: HouseholdRow) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const recent = newerFirst<HouseholdRow>((row) => row.lastActiveAt);
const newest = newerFirst<HouseholdRow>((row) => row.createdAt);

const ORDER: Record<HouseholdSort, (a: HouseholdRow, b: HouseholdRow) => number> = {
  ostatnio: byKeys(recent, newest, byId),
  osoby: byKeys(largerFirst((row) => row.members.length), recent, byId),
  listy: byKeys(largerFirst((row) => row.lists), recent, byId),
  zakupy: byKeys(largerFirst((row) => row.finishedShopping), recent, byId),
  ai: byKeys(largerFirst((row) => row.ai), recent, byId),
  plan: byKeys(largerFirst((row) => PLAN_RANK[row.plan]), recent, byId),
  nowe: byKeys(newest, byId),
  nazwa: byKeys(alphabetical((row) => row.name), newest, byId),
};

export type HouseholdsResult = Page<HouseholdRow> & {
  /** Homes the account switch lets in, before search and chips. */
  households: number;
  /** Homes left out by the default switch; 0 otherwise. */
  hiddenTagged: number;
  /** Shared homes and homes per plan with the other filters on: numbers on the chips. */
  sharedCount: number;
  planCounts: Map<PlanKind, number>;
};

export function selectHouseholds(
  rows: readonly HouseholdRow[],
  query: HouseholdQuery,
  size = PAGE_SIZE,
): HouseholdsResult {
  const allowed = rows.filter((row) => householdPassesTagged(row, query.tagged));
  const found = allowed.filter((row) =>
    matchesQuery(
      [row.name, ...row.members.flatMap((member) => [personName(member), member.email])],
      query.q,
    ),
  );
  const sharedFits = (row: HouseholdRow) => !query.shared || row.members.length >= 2;
  const planFits = (row: HouseholdRow) => !query.plan || row.plan === query.plan;
  const shown = found.filter((row) => sharedFits(row) && planFits(row)).sort(ORDER[query.sort]);

  return {
    ...pageOf(shown, query.page, size),
    households: allowed.length,
    hiddenTagged: query.tagged === "hide" ? rows.length - allowed.length : 0,
    sharedCount: found.filter((row) => planFits(row) && row.members.length >= 2).length,
    planCounts: countBy(found.filter(sharedFits), (row) => row.plan),
  };
}

const MEMBER_NAMES_SHOWN = 3;

export type HouseholdView = {
  id: string;
  name: string;
  /** "Ania K., Tomek N. i 2 więcej". */
  memberNames: string;
  memberCount: number;
  /** Labels of tagged people in the home, each once: "Moje", "Test". */
  tags: string[];
  lists: number;
  finishedShopping: number;
  ai: number;
  lastActive: string;
  created: string;
  plan: PlanKind;
  planLabel: string;
  /** "do 29 XII" or "". */
  planEnd: string;
};

export function householdView(row: HouseholdRow, now: Date): HouseholdView {
  const names = row.members.map((member) => personName(member));
  const extra = names.length - MEMBER_NAMES_SHOWN;
  const tags = [
    ...new Set(
      row.members
        .map((member) => accountTagLabel(member.accountTag))
        .filter((tag): tag is string => tag !== null),
    ),
  ];
  return {
    id: row.id,
    name: row.name,
    memberNames:
      names.length === 0
        ? "Nikogo w domu"
        : extra > 0
          ? `${names.slice(0, MEMBER_NAMES_SHOWN).join(", ")} i ${extra} ${plural(extra, "osoba", "osoby", "osób")} więcej`
          : names.join(", "),
    memberCount: row.members.length,
    tags,
    lists: row.lists,
    finishedShopping: row.finishedShopping,
    ai: row.ai,
    lastActive: row.lastActiveAt ? lastSeenLabel(row.lastActiveAt, now) : "nic jeszcze",
    created: dateLabel(row.createdAt, now),
    plan: row.plan,
    planLabel: PLAN_LABEL[row.plan],
    planEnd: planEndLabel(row.plan, row.planEnds, now),
  };
}

/** "46 domów", "1 dom", "2 domy". */
export function householdsCount(n: number): string {
  return `${n} ${plural(n, "dom", "domy", "domów")}`;
}

export function hiddenHouseholdsSentence(hidden: number): string {
  if (hidden === 0) return "";
  return `Ukryto ${householdsCount(hidden)} bez zwykłych kont, na przykład tylko z Twoim kontem.`;
}
