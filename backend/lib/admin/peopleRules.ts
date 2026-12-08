/**
 * The "Ludzie" table: filters, order and what each row says. Pure: no database, tests in
 * peopleRules.test.ts.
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
  passesTagged,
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
import { ADMIN_PEOPLE, INCLUDE_TAGGED_PARAM } from "./paths";
import {
  dateLabel,
  PLAN_LABEL,
  PLAN_PARAM,
  PLAN_RANK,
  readPlanParam,
  type PlanKind,
} from "./planRules";
import {
  accountTagLabel,
  avatarTone,
  deviceLabel,
  initials,
  lastSeenLabel,
  personName,
} from "./presenceRules";

export type PersonRow = {
  id: string;
  email: string;
  displayName: string | null;
  lastNameInitial: string | null;
  /** regular, own, test or store_review. */
  accountTag: string;
  createdAt: Date;
  /** The newest sign of use: the last request, a list, a product, AI or shopping. */
  lastActiveAt: Date | null;
  /** ios, android, web or other: from the last request, else the newest push device. */
  platform: string | null;
  version: string | null;
  /** Households, the first joined first. */
  homes: string[];
  /** Lists the person created, deleted ones too. */
  lists: number;
  /** AI proposals the person asked for. */
  ai: number;
  /** The best plan of the person's households. */
  plan: PlanKind;
};

export const PEOPLE_SORTS = ["ostatnio", "nowe", "listy", "ai", "plan", "nazwa"] as const;
export type PeopleSort = (typeof PEOPLE_SORTS)[number];

export const PHONES = ["iphone", "android", "inne"] as const;
export type Phone = (typeof PHONES)[number];

export const PHONE_LABEL: Record<Phone, string> = {
  iphone: "iPhone",
  android: "Android",
  inne: "Inny albo nieznany",
};

export type PeopleQuery = {
  q: string;
  sort: PeopleSort;
  phone: Phone | null;
  plan: PlanKind | null;
  tagged: TaggedFilter;
  page: number;
};

export function phoneOf(platform: string | null): Phone {
  if (platform === "ios") return "iphone";
  if (platform === "android") return "android";
  return "inne";
}

export function readPeopleQuery(params: SearchParamsRecord): PeopleQuery {
  const phone = readChoice<Phone | "">(params.telefon, PHONES, "");
  return {
    q: readQuery(params.q),
    sort: readChoice(params.sort, PEOPLE_SORTS, "ostatnio"),
    phone: phone || null,
    plan: readPlanParam(params.plan),
    tagged: readTaggedFilter(params[INCLUDE_TAGGED_PARAM]),
    page: readPage(params.strona),
  };
}

/** A link to the table with some settings changed; a change of filter starts at page 1. */
export function peopleHref(query: PeopleQuery, changes: Partial<PeopleQuery> = {}): string {
  const next: PeopleQuery = { ...query, page: 1, ...changes };
  return hrefWith(ADMIN_PEOPLE, {
    q: next.q,
    sort: next.sort === "ostatnio" ? null : next.sort,
    telefon: next.phone,
    plan: next.plan ? PLAN_PARAM[next.plan] : null,
    [INCLUDE_TAGGED_PARAM]: taggedParam(next.tagged),
    strona: next.page > 1 ? next.page : null,
  });
}

const byId = (a: PersonRow, b: PersonRow) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const recent = newerFirst<PersonRow>((row) => row.lastActiveAt);
const newest = newerFirst<PersonRow>((row) => row.createdAt);

const ORDER: Record<PeopleSort, (a: PersonRow, b: PersonRow) => number> = {
  ostatnio: byKeys(recent, newest, byId),
  nowe: byKeys(newest, byId),
  listy: byKeys(largerFirst((row) => row.lists), recent, byId),
  ai: byKeys(largerFirst((row) => row.ai), recent, byId),
  plan: byKeys(largerFirst((row) => PLAN_RANK[row.plan]), recent, byId),
  nazwa: byKeys(alphabetical((row) => personName(row)), newest, byId),
};

export type PeopleResult = Page<PersonRow> & {
  /** Accounts the account switch lets in, before search and chips. */
  accounts: number;
  /** Tagged accounts left out by the default switch; 0 otherwise. */
  hiddenTagged: number;
  /** Rows per plan and per phone with the other filters on: the numbers on the chips. */
  planCounts: Map<PlanKind, number>;
  phoneCounts: Map<Phone, number>;
};

export function selectPeople(
  rows: readonly PersonRow[],
  query: PeopleQuery,
  size = PAGE_SIZE,
): PeopleResult {
  const accounts = rows.filter((row) => passesTagged(row.accountTag, query.tagged));
  const found = accounts.filter((row) =>
    matchesQuery([personName(row), row.email, ...row.homes], query.q),
  );
  const phoneFits = (row: PersonRow) => !query.phone || phoneOf(row.platform) === query.phone;
  const planFits = (row: PersonRow) => !query.plan || row.plan === query.plan;
  const shown = found.filter((row) => phoneFits(row) && planFits(row)).sort(ORDER[query.sort]);

  return {
    ...pageOf(shown, query.page, size),
    accounts: accounts.length,
    hiddenTagged:
      query.tagged === "hide" ? rows.filter((row) => row.accountTag !== "regular").length : 0,
    planCounts: countBy(found.filter(phoneFits), (row) => row.plan),
    phoneCounts: countBy(found.filter(planFits), (row) => phoneOf(row.platform)),
  };
}

export type PersonView = {
  id: string;
  name: string;
  email: string;
  initials: string;
  tone: 0 | 1 | 2 | 3;
  tag: string | null;
  /** "dziś 7:50". */
  lastActive: string;
  /** "3 XII". */
  joined: string;
  /** "iPhone, 1.0.10", or "nie wiadomo". */
  device: string;
  homes: string;
  lists: number;
  ai: number;
  plan: PlanKind;
  planLabel: string;
};

export function personView(row: PersonRow, now: Date): PersonView {
  const name = personName(row);
  return {
    id: row.id,
    name,
    email: row.email,
    initials: initials(name),
    tone: avatarTone(row.id),
    tag: accountTagLabel(row.accountTag),
    lastActive: lastSeenLabel(row.lastActiveAt, now),
    joined: dateLabel(row.createdAt, now),
    device: deviceLabel(row.platform, row.version) || "nie wiadomo",
    homes: row.homes.join(", "),
    lists: row.lists,
    ai: row.ai,
    plan: row.plan,
    planLabel: PLAN_LABEL[row.plan],
  };
}

/** "43 konta", "1 konto", "5 kont". */
export function accountsCount(n: number): string {
  return `${n} ${plural(n, "konto", "konta", "kont")}`;
}

/** The line under a table when the switch hides tagged accounts. */
export function hiddenAccountsSentence(hidden: number): string {
  if (hidden === 0) return "";
  return `Ukryto ${accountsCount(hidden)} z etykietą Moje, Test albo Recenzja.`;
}
