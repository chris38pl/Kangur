/**
 * Query parameters of the panel's tables: test accounts, search, choices, pages and links.
 * Pure: no database, tests in listParams.test.ts.
 */

export type ParamValue = string | string[] | undefined;
export type SearchParamsRecord = Record<string, ParamValue>;

/**
 * Which accounts a table shows. hide: ordinary accounts only (the default). show: every
 * account, tagged ones with a label. only: the owner's own, test and store review accounts.
 */
export type TaggedFilter = "hide" | "show" | "only";

/** `?testowe=tylko` shows only tagged accounts. `?testowe=1` keeps meaning "show them too". */
export const TAGGED_ONLY = "tylko";

export const TAGGED_LABEL: Record<TaggedFilter, string> = {
  hide: "Bez testowych",
  show: "Wszystkie konta",
  only: "Testowe i moje",
};

export const TAGGED_FILTERS: readonly TaggedFilter[] = ["hide", "show", "only"];

function first(value: ParamValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function readTaggedFilter(value: ParamValue): TaggedFilter {
  const v = first(value);
  if (v === "1") return "show";
  if (v === TAGGED_ONLY) return "only";
  return "hide";
}

/** The `testowe` value that keeps the filter in a link; none for the default. */
export function taggedParam(filter: TaggedFilter): string | null {
  if (filter === "show") return "1";
  if (filter === "only") return TAGGED_ONLY;
  return null;
}

/** Ordinary accounts are "regular"; own, test and store_review are tagged. */
export function passesTagged(accountTag: string, filter: TaggedFilter): boolean {
  if (filter === "show") return true;
  const tagged = accountTag !== "regular";
  return filter === "only" ? tagged : !tagged;
}

/** One of `choices`, else `fallback`. */
export function readChoice<T extends string>(
  value: ParamValue,
  choices: readonly T[],
  fallback: T,
): T {
  const v = first(value);
  return v !== undefined && (choices as readonly string[]).includes(v) ? (v as T) : fallback;
}

const MAX_PAGE = 10_000;

/** A page number from 1; anything else is page 1. */
export function readPage(value: ParamValue): number {
  const v = first(value);
  if (!v || !/^\d{1,6}$/.test(v)) return 1;
  return Math.min(Math.max(Number(v), 1), MAX_PAGE);
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** A row id from the address (`?osoba=`, `?dom=`), else null. */
export function readId(value: ParamValue): string | null {
  const v = first(value);
  return v && ID_PATTERN.test(v) ? v : null;
}

export const QUERY_MAX_LENGTH = 100;

export function readQuery(value: ParamValue): string {
  return (first(value) ?? "").trim().slice(0, QUERY_MAX_LENGTH);
}

/** Lower case without Polish marks, so "lodz" finds "Łódź". */
export function searchKey(text: string): string {
  return text
    .toLocaleLowerCase("pl-PL")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ł/g, "l");
}

/** Every word of the query is in one of the texts. An empty query matches everything. */
export function matchesQuery(
  texts: readonly (string | null | undefined)[],
  query: string,
): boolean {
  const words = searchKey(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = texts
    .filter((text): text is string => !!text)
    .map(searchKey)
    .join("\n");
  return words.every((word) => haystack.includes(word));
}

export const PAGE_SIZE = 50;

export type Page<T> = {
  rows: T[];
  /** From 1, never past the last page. */
  page: number;
  pages: number;
  total: number;
  /** Position of the first and last row shown, from 1; 0 when there are none. */
  first: number;
  last: number;
};

export function pageOf<T>(rows: readonly T[], page: number, size = PAGE_SIZE): Page<T> {
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * size;
  const slice = rows.slice(start, start + size);
  return {
    rows: slice,
    page: current,
    pages,
    total,
    first: slice.length === 0 ? 0 : start + 1,
    last: start + slice.length,
  };
}

/** "/admin/ludzie?sort=listy&testowe=1": empty, null and false values are left out. */
export function hrefWith(
  path: string,
  params: Record<string, string | number | null | undefined | false>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === false || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

/** Sort by several keys: the first that tells two rows apart decides. */
export function byKeys<T>(...keys: ((a: T, b: T) => number)[]): (a: T, b: T) => number {
  return (a, b) => {
    for (const key of keys) {
      const result = key(a, b);
      if (result !== 0) return result;
    }
    return 0;
  };
}

/** Newer first; unknown dates last. */
export function newerFirst<T>(get: (row: T) => Date | null): (a: T, b: T) => number {
  return (a, b) => {
    const x = get(a)?.getTime() ?? -Infinity;
    const y = get(b)?.getTime() ?? -Infinity;
    return x === y ? 0 : x > y ? -1 : 1;
  };
}

/** Larger first. */
export function largerFirst<T>(get: (row: T) => number): (a: T, b: T) => number {
  return (a, b) => get(b) - get(a);
}

const COLLATOR = new Intl.Collator("pl-PL", { sensitivity: "base", numeric: true });

/** A to Z the Polish way. */
export function alphabetical<T>(get: (row: T) => string): (a: T, b: T) => number {
  return (a, b) => COLLATOR.compare(get(a), get(b));
}

/** Counts per value, for the numbers on filter chips. */
export function countBy<T, K extends string>(rows: readonly T[], key: (row: T) => K): Map<K, number> {
  const counts = new Map<K, number>();
  for (const row of rows) counts.set(key(row), (counts.get(key(row)) ?? 0) + 1);
  return counts;
}
