/**
 * Zgłoszenia: bugs and ideas sent from the app. Pure rules for the page, the menu count and the
 * Przegląd card; tests in feedbackRules.test.ts. The title and text are what the person wrote to
 * us; list and product names never appear here.
 */

import { eventWhen, languageLabel } from "./eventRules";
import {
  hrefWith,
  passesTagged,
  readChoice,
  readPage,
  readTaggedFilter,
  taggedParam,
  type SearchParamsRecord,
  type TaggedFilter,
} from "./listParams";
import { plural } from "./overviewRules";
import { ADMIN_FEEDBACK, INCLUDE_TAGGED_PARAM } from "./paths";
import { accountTagLabel, avatarTone, initials, personName, platformLabel } from "./presenceRules";

export const FEEDBACK_STATUSES = ["NEW", "TRIAGED", "IN_PROGRESS", "DONE", "RELEASED"] as const;
export type FeedbackStatusId = (typeof FEEDBACK_STATUSES)[number];

export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatusId, string> = {
  NEW: "Nowe",
  TRIAGED: "Przejrzane",
  IN_PROGRESS: "W toku",
  DONE: "Gotowe",
  RELEASED: "Wydane",
};

export type FeedbackTypeId = "BUG" | "FEATURE_REQUEST";

export const FEEDBACK_TYPE_LABEL: Record<FeedbackTypeId, string> = {
  BUG: "Błąd",
  FEATURE_REQUEST: "Pomysł",
};

/** `?stan=`: which statuses the list shows. Open ones by default. */
export const FEEDBACK_SCOPES = ["otwarte", "nowe", "zamkniete", "wszystkie"] as const;
export type FeedbackScope = (typeof FEEDBACK_SCOPES)[number];

export const FEEDBACK_SCOPE_LABEL: Record<FeedbackScope, string> = {
  otwarte: "Otwarte",
  nowe: "Nowe",
  zamkniete: "Zamknięte",
  wszystkie: "Wszystkie",
};

export const FEEDBACK_SCOPE_STATUSES: Record<FeedbackScope, readonly FeedbackStatusId[]> = {
  otwarte: ["NEW", "TRIAGED", "IN_PROGRESS"],
  nowe: ["NEW"],
  zamkniete: ["DONE", "RELEASED"],
  wszystkie: FEEDBACK_STATUSES,
};

/** `?rodzaj=`: bugs or ideas; both by default. */
export const FEEDBACK_KINDS = ["blad", "pomysl"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

const KIND_TYPE: Record<FeedbackKind, FeedbackTypeId> = { blad: "BUG", pomysl: "FEATURE_REQUEST" };

export const FEEDBACK_KIND_LABEL: Record<FeedbackKind, string> = { blad: "Błędy", pomysl: "Pomysły" };

export type FeedbackQuery = {
  scope: FeedbackScope;
  kind: FeedbackKind | null;
  tagged: TaggedFilter;
  page: number;
};

export function readFeedbackQuery(params: SearchParamsRecord): FeedbackQuery {
  const kind = readChoice<FeedbackKind | "">(params.rodzaj, FEEDBACK_KINDS, "");
  return {
    scope: readChoice(params.stan, FEEDBACK_SCOPES, "otwarte"),
    kind: kind || null,
    tagged: readTaggedFilter(params[INCLUDE_TAGGED_PARAM]),
    page: readPage(params.strona),
  };
}

/** A link to the list with some settings changed; a change of filter starts at page 1. */
export function feedbackHref(query: FeedbackQuery, changes: Partial<FeedbackQuery> = {}): string {
  const next: FeedbackQuery = { ...query, page: 1, ...changes };
  return hrefWith(ADMIN_FEEDBACK, {
    stan: next.scope === "otwarte" ? null : next.scope,
    rodzaj: next.kind,
    [INCLUDE_TAGGED_PARAM]: taggedParam(next.tagged),
    strona: next.page > 1 ? next.page : null,
  });
}

/** One feedback row as features/admin/feedback.ts reads it. */
export type FeedbackRow = {
  id: string;
  type: FeedbackTypeId;
  status: FeedbackStatusId;
  title: string;
  description: string;
  language: string;
  attachmentUrl: string | null;
  adminNote: string | null;
  appVersion: string | null;
  buildNumber: string | null;
  platform: string | null;
  deviceModel: string | null;
  osVersion: string | null;
  createdAt: Date;
  person: {
    id: string;
    email: string;
    displayName: string | null;
    lastNameInitial: string | null;
    accountTag: string;
  };
  household: { id: string; name: string } | null;
};

export function passesFeedbackQuery(
  row: Pick<FeedbackRow, "status" | "type" | "person">,
  query: Pick<FeedbackQuery, "scope" | "kind" | "tagged">,
): boolean {
  if (!FEEDBACK_SCOPE_STATUSES[query.scope].includes(row.status)) return false;
  if (query.kind && row.type !== KIND_TYPE[query.kind]) return false;
  return passesTagged(row.person.accountTag, query.tagged);
}

/** The number on each status chip: the kind and the accounts as they are now. */
export function feedbackScopeCounts(
  rows: readonly Pick<FeedbackRow, "status" | "type" | "person">[],
  query: Pick<FeedbackQuery, "kind" | "tagged">,
): Record<FeedbackScope, number> {
  const counts = { otwarte: 0, nowe: 0, zamkniete: 0, wszystkie: 0 };
  for (const scope of FEEDBACK_SCOPES) {
    counts[scope] = rows.filter((row) => passesFeedbackQuery(row, { ...query, scope })).length;
  }
  return counts;
}

/** Twenty a page: each one is a card with its text and a form. */
export const FEEDBACK_PAGE_SIZE = 20;

/** Newest first; the id breaks ties. */
export function feedbackOrder(a: FeedbackRow, b: FeedbackRow): number {
  const byTime = b.createdAt.getTime() - a.createdAt.getTime();
  if (byTime !== 0) return byTime;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** "1 nowe", "3 nowe", "5 nowych". */
export function newFeedbackLabel(n: number): string {
  return `${n} ${plural(n, "nowe", "nowe", "nowych")}`;
}

const OS_NAME: Record<string, string> = { ios: "iOS", android: "Android" };

/** "iOS 27.2.1, iPhone 16 Pro Max, Kangur 1.0.10 (52)": what the app sent, in that order. */
export function feedbackDevice(
  row: Pick<FeedbackRow, "platform" | "osVersion" | "deviceModel" | "appVersion" | "buildNumber">,
): string {
  const platform = row.platform?.toLowerCase() ?? "";
  const os = OS_NAME[platform] ?? platformLabel(platform);
  const system = row.osVersion ? [os, row.osVersion.trim()].filter(Boolean).join(" ") : os;
  const app = row.appVersion
    ? `Kangur ${row.appVersion.trim()}${row.buildNumber ? ` (${row.buildNumber.trim()})` : ""}`
    : null;
  return [system, row.deviceModel?.trim(), app].filter(Boolean).join(", ");
}

/**
 * Screenshots go through UploadThing (app/api/uploadthing/core.ts), but the app sends the link
 * itself, so the panel opens only UploadThing's https addresses and drops anything else.
 */
export function safeAttachmentUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) return null;
    const host = parsed.hostname.toLowerCase();
    return host === "utfs.io" || host.endsWith(".ufs.sh") ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export type FeedbackView = {
  id: string;
  type: FeedbackTypeId;
  typeLabel: string;
  status: FeedbackStatusId;
  statusLabel: string;
  title: string;
  description: string;
  when: string;
  who: string;
  whoId: string;
  initials: string;
  tone: 0 | 1 | 2 | 3;
  tag: string | null;
  household: { id: string; name: string } | null;
  device: string;
  language: string | null;
  attachmentUrl: string | null;
  adminNote: string;
};

export function feedbackView(row: FeedbackRow, now: Date): FeedbackView {
  const who = personName(row.person);
  return {
    id: row.id,
    type: row.type,
    typeLabel: FEEDBACK_TYPE_LABEL[row.type],
    status: row.status,
    statusLabel: FEEDBACK_STATUS_LABEL[row.status],
    title: row.title.trim(),
    description: row.description.trim(),
    when: eventWhen(row.createdAt, now),
    who,
    whoId: row.person.id,
    initials: initials(who),
    tone: avatarTone(row.person.id),
    tag: accountTagLabel(row.person.accountTag),
    household: row.household,
    device: feedbackDevice(row),
    language: languageLabel(row.language),
    attachmentUrl: safeAttachmentUrl(row.attachmentUrl),
    adminNote: row.adminNote ?? "",
  };
}

/** The status form: one of the five statuses, else null. */
export function readFeedbackStatus(value: unknown): FeedbackStatusId | null {
  return typeof value === "string" && (FEEDBACK_STATUSES as readonly string[]).includes(value)
    ? (value as FeedbackStatusId)
    : null;
}

/** The app's API takes notes up to 4000 characters (features/feedback/schemas.ts). */
export const ADMIN_NOTE_MAX_LENGTH = 4000;

/** The note as typed, trimmed and cut to the limit; empty means none. */
export function cleanAdminNote(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const note = [...value.trim()].slice(0, ADMIN_NOTE_MAX_LENGTH).join("").trim();
  return note === "" ? null : note;
}

export const FEEDBACK_MESSAGE = {
  saved: "Zapisane.",
  missing: "Nie ma już tego zgłoszenia.",
  badStatus: "Wybierz stan zgłoszenia.",
} as const;
