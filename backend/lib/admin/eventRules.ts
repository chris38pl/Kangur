/**
 * "Co się działo": what each event is called and what its detail says. Counts only, never
 * list or product names. Labels are nouns, so they say nothing about anyone's gender.
 * Pure: no database, tests in eventRules.test.ts.
 */

import {
  hrefWith,
  readChoice,
  readId,
  readTaggedFilter,
  taggedParam,
  type ParamValue,
  type SearchParamsRecord,
  type TaggedFilter,
} from "./listParams";
import { addDays, plural, warsawDay, warsawTime } from "./overviewRules";
import { ADMIN_ACTIVITY, INCLUDE_TAGGED_PARAM } from "./paths";
import { dateLabel } from "./planRules";
import { accountTagLabel, avatarTone, initials, personName, platformLabel } from "./presenceRules";

export const EVENT_KINDS = ["konto", "dom", "lista", "ai", "zakupy", "premium"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const EVENT_KIND_LABEL: Record<EventKind, string> = {
  konto: "Konta",
  dom: "Domy",
  lista: "Listy",
  ai: "AI",
  zakupy: "Zakupy",
  premium: "Premium",
};

export const EVENT_TYPES = [
  "account_created",
  "household_created",
  "member_joined",
  "invitation_created",
  "list_created",
  "carry_over",
  "ai_run",
  "shopping_started",
  "shopping_finished",
  "purchase",
  "grant_created",
  "grant_revoked",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_KIND_OF: Record<EventType, EventKind> = {
  account_created: "konto",
  household_created: "dom",
  member_joined: "dom",
  invitation_created: "dom",
  list_created: "lista",
  carry_over: "lista",
  ai_run: "ai",
  shopping_started: "zakupy",
  shopping_finished: "zakupy",
  purchase: "premium",
  grant_created: "premium",
  grant_revoked: "premium",
};

export type EventPerson = {
  id: string;
  email: string;
  displayName: string | null;
  lastNameInitial: string | null;
  accountTag: string;
};

export type EventRow = {
  /** "<type>:<row id>": unique, and the second sort key after the time. */
  key: string;
  at: Date;
  /** The database time to the microsecond, for the "Starsze" link. */
  atText: string;
  type: EventType;
  /** Who did it. Null for grants written in SQL before the panel. */
  actor: EventPerson | null;
  household: string | null;
  householdId: string | null;
  /** Counts and codes from features/admin/events.ts, by type. */
  data: Record<string, unknown>;
};

function num(data: Record<string, unknown>, key: string): number | null {
  const value = data[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function text(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/**
 * A timestamp column inside JSON: "2026-12-29T10:00:00.123456", UTC without a zone, like
 * every timestamp in this database.
 */
export function jsonTime(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(\.\d+)?$/.exec(value);
  if (!match) return null;
  const fraction = match[2] ? match[2].slice(0, 4).padEnd(4, "0") : "";
  const date = new Date(`${match[1]}${fraction}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Parts joined with commas, the first letter upper case ("iPhone" stays as it is). */
function sentence(parts: readonly (string | null | undefined | false)[]): string {
  const joined = parts.filter(Boolean).join(", ");
  if (joined.startsWith("iPhone")) return joined;
  return joined.charAt(0).toLocaleUpperCase("pl-PL") + joined.slice(1);
}

export function productsCount(n: number): string {
  return `${n} ${plural(n, "produkt", "produkty", "produktów")}`;
}

function peopleInHome(n: number): string {
  return `dom ma ${n} ${plural(n, "osobę", "osoby", "osób")}`;
}

/** The names the app uses: "Zdjęcie", "Schowek", "Z przepisu", "Propozycja z historii". */
export const AI_SOURCE_LABEL: Record<string, string> = {
  text: "AI z tekstu",
  screenshot: "AI ze zdjęcia",
  clipboard: "AI ze schowka",
  history: "AI z historii",
  meal: "AI z przepisu",
};

export const AI_STATUS_LABEL: Record<string, string> = {
  applied: "przyjęte",
  abandoned: "odrzucone",
  proposed: "bez decyzji",
};

/** The 10 app languages (shared/locales.ts). */
const LANGUAGE_LABEL: Record<string, string> = {
  pl: "język polski",
  en: "język angielski",
  de: "język niemiecki",
  ru: "język rosyjski",
  uk: "język ukraiński",
  fr: "język francuski",
  es: "język hiszpański",
  it: "język włoski",
  cs: "język czeski",
  be: "język białoruski",
};

/** "język polski" for a locale such as "pl-PL", else null. */
export function languageLabel(locale: string | null | undefined): string | null {
  return LANGUAGE_LABEL[locale?.slice(0, 2).toLowerCase() ?? ""] ?? null;
}

const STORE_LABEL: Record<string, string> = {
  apple: "App Store",
  google: "Google Play",
  stripe: "Stripe",
};

const PERIOD_LABEL: Record<string, string> = {
  PREMIUM_MONTHLY: "miesięczne",
  PREMIUM_YEARLY: "roczne",
};

const INVITE_STATUS_LABEL: Record<string, string> = {
  accepted: "przyjęte",
  revoked: "cofnięte",
};

const NOTE_MAX_LENGTH = 60;

/** "23 min", "1 godz. 5 min", "ponad dobę". */
export function durationLabel(minutes: number): string {
  if (minutes < 1) return "poniżej minuty";
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest > 0 ? `${hours} godz. ${rest} min` : `${hours} godz.`;
  }
  return "ponad dobę";
}

function shorten(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

export type EventDescription = { label: string; detail: string };

export type PurchaseFacts = {
  provider: string | null;
  productId: string | null;
  status: string | null;
  expiresAt: Date | null;
  /** Apple Sandbox or a Google license tester. */
  test: boolean;
};

/** "Zakup Premium" or "Okres próbny", then "App Store, miesięczne, do 29 XII, Sandbox". */
export function purchaseSummary(purchase: PurchaseFacts, now: Date): EventDescription {
  const { status, expiresAt: ends } = purchase;
  const end = ends
    ? ends > now
      ? `do ${dateLabel(ends, now)}`
      : `wygasło ${dateLabel(ends, now)}`
    : null;
  return {
    label: status === "trialing" ? "Okres próbny" : "Zakup Premium",
    detail: sentence([
      STORE_LABEL[purchase.provider ?? ""],
      PERIOD_LABEL[purchase.productId ?? ""],
      end,
      status === "cancelled" && ends && ends > now ? "bez odnowienia" : null,
      status === "revoked" ? "zwrot" : null,
      purchase.test ? "Sandbox" : null,
    ]),
  };
}

export function describeEvent(row: EventRow, now: Date): EventDescription {
  const d = row.data;
  switch (row.type) {
    case "account_created":
      return {
        label: "Nowe konto",
        detail: sentence([platformLabel(text(d, "platform")), languageLabel(text(d, "locale"))]),
      };
    case "household_created":
      return { label: "Nowy dom", detail: sentence([peopleInHome(num(d, "members") ?? 0)]) };
    case "member_joined": {
      const via = text(d, "via");
      const inviterEmail = text(d, "inviterEmail");
      const inviter = inviterEmail
        ? personName({
            email: inviterEmail,
            displayName: text(d, "inviterDisplayName"),
            lastNameInitial: text(d, "inviterLastNameInitial"),
          })
        : null;
      const invite = via
        ? `zaproszenie${inviter ? `: ${inviter}` : ""} (${via === "link" ? "link" : "e-mail"})`
        : null;
      return {
        label: "Dołączenie do domu",
        detail: sentence([invite, peopleInHome(num(d, "members") ?? 0)]),
      };
    }
    case "invitation_created": {
      const status = text(d, "status") ?? "";
      const expires = jsonTime(d.expiresAt);
      const state =
        INVITE_STATUS_LABEL[status] ??
        (expires && expires <= now ? "wygasło" : "czeka na przyjęcie");
      return {
        label: "Zaproszenie do domu",
        detail: sentence([text(d, "via") === "link" ? "link" : "e-mail", state]),
      };
    }
    case "list_created": {
      const source = text(d, "aiSource");
      return {
        label: d.first === true ? "Pierwsza lista" : "Nowa lista",
        detail: sentence([
          productsCount(num(d, "items") ?? 0),
          source ? (AI_SOURCE_LABEL[source] ?? "AI") : null,
          d.deleted === true ? "usunięta" : null,
        ]),
      };
    }
    case "carry_over":
      return {
        label: d.createdNew === true ? "Braki na nową listę" : "Braki dopisane do listy",
        detail: sentence([productsCount(num(d, "items") ?? 0)]),
      };
    case "ai_run": {
      const items = num(d, "items");
      return {
        label: AI_SOURCE_LABEL[text(d, "source") ?? ""] ?? "AI",
        detail: sentence([
          items === null ? null : productsCount(items),
          AI_STATUS_LABEL[text(d, "status") ?? ""],
        ]),
      };
    }
    case "shopping_started":
      return {
        label: "Początek zakupów",
        detail: sentence([`${productsCount(num(d, "items") ?? 0)} na liście`]),
      };
    case "shopping_finished": {
      const minutes = num(d, "minutes");
      return {
        label: "Koniec zakupów",
        detail: sentence([
          `${num(d, "bought") ?? 0} z ${num(d, "total") ?? 0} kupione`,
          minutes === null ? null : durationLabel(minutes),
        ]),
      };
    }
    case "purchase":
      return purchaseSummary(
        {
          provider: text(d, "provider"),
          productId: text(d, "productId"),
          status: text(d, "status"),
          expiresAt: jsonTime(d.expiresAt),
          test: d.test === true,
        },
        now,
      );
    case "grant_created": {
      const ends = jsonTime(d.endsAt);
      const note = text(d, "note");
      return {
        label: "Ręczne Premium",
        detail: sentence([
          ends ? `do ${dateLabel(ends, now)}` : "bez końca",
          note ? `„${shorten(note, NOTE_MAX_LENGTH)}”` : null,
        ]),
      };
    }
    case "grant_revoked":
      return { label: "Ręczne Premium odebrane", detail: "" };
  }
}

/** "dziś 8:05", "wczoraj 23:02", "3 XII, 14:10". */
export function eventWhen(at: Date, now: Date): string {
  const day = warsawDay(at);
  const today = warsawDay(now);
  const time = warsawTime(at);
  if (day === today) return `dziś ${time}`;
  if (day === addDays(today, -1)) return `wczoraj ${time}`;
  return `${dateLabel(at, now)}, ${time}`;
}

export type EventView = {
  key: string;
  when: string;
  kind: EventKind;
  label: string;
  detail: string;
  /**
   * A person's name, or for a grant with no panel account the name written with it
   * ("Claude Code"). Empty for other grants written in SQL before the panel.
   */
  who: string;
  initials: string;
  tone: 0 | 1 | 2 | 3;
  tag: string | null;
  /** Links to the person and household cards; null when there is none. */
  whoId: string | null;
  household: string;
  householdId: string | null;
};

export function eventView(row: EventRow, now: Date): EventView {
  const who = row.actor
    ? personName(row.actor)
    : row.type === "grant_created"
      ? (text(row.data, "by")?.trim() ?? "")
      : "";
  return {
    key: row.key,
    when: eventWhen(row.at, now),
    kind: EVENT_KIND_OF[row.type],
    ...describeEvent(row, now),
    who,
    initials: who ? initials(who) : "",
    tone: row.actor ? avatarTone(row.actor.id) : 0,
    tag: row.actor ? accountTagLabel(row.actor.accountTag) : null,
    whoId: row.actor?.id ?? null,
    household: row.household ?? "",
    householdId: row.householdId,
  };
}

/** Where the next page starts: the last row shown. */
export type EventCursor = { atText: string; key: string };

const CURSOR_PATTERN =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?)_([a-z]+:[A-Za-z0-9_-]{1,64})$/;

export function readEventCursor(value: ParamValue): EventCursor | null {
  const v = Array.isArray(value) ? value[0] : value;
  const match = v ? CURSOR_PATTERN.exec(v) : null;
  return match ? { atText: match[1]!, key: match[2]! } : null;
}

export function writeEventCursor(cursor: EventCursor): string {
  return `${cursor.atText}_${cursor.key}`;
}

export type EventsQuery = {
  kind: EventKind | null;
  tagged: TaggedFilter;
  /** Show events older than this one; null for the newest. */
  before: EventCursor | null;
  /** One person's events (`?osoba=`), whatever the account switch says. */
  person: string | null;
  /** One household's events (`?dom=`), whatever the account switch says. */
  household: string | null;
};

export function readEventsQuery(params: SearchParamsRecord): EventsQuery {
  const kind = readChoice<EventKind | "">(params.rodzaj, EVENT_KINDS, "");
  return {
    kind: kind || null,
    tagged: readTaggedFilter(params[INCLUDE_TAGGED_PARAM]),
    before: readEventCursor(params.przed),
    person: readId(params.osoba),
    household: readId(params.dom),
  };
}

/** A link to the activity with some settings changed; a change of filter starts at the top. */
export function eventsHref(query: EventsQuery, changes: Partial<EventsQuery> = {}): string {
  const next: EventsQuery = { ...query, before: null, ...changes };
  return hrefWith(ADMIN_ACTIVITY, {
    rodzaj: next.kind,
    osoba: next.person,
    dom: next.household,
    [INCLUDE_TAGGED_PARAM]: taggedParam(next.tagged),
    przed: next.before ? writeEventCursor(next.before) : null,
  });
}

/** Rows asked for on one page of the activity. */
export const EVENTS_PAGE_SIZE = 50;
