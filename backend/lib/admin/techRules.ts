/**
 * "Technika": what failed in the app and on the server, from PostHog events, and the phones
 * that get notifications, from the database. Pure rules for the page, the menu mark and the
 * Przegląd card; tests in techRules.test.ts. Counts and error codes only, never names.
 */

import { AI_SOURCE_NAME } from "./aiRules";
import { hrefWith, readChoice, type SearchParamsRecord } from "./listParams";
import { dayShort, PERIODS, plural, warsawDay, warsawTime, type PeriodId } from "./overviewRules";
import { ADMIN_TECH } from "./paths";

/** Unlike AI and Przegląd, the periods end now: a failure today matters today. */
export const TECH_PERIOD_LABEL: Record<PeriodId, string> = {
  "1": "24 godziny",
  "7": "7 dni",
  "28": "28 dni",
};

export const DEFAULT_TECH_PERIOD: PeriodId = "7";

/** The period behind the menu mark and the Przegląd card. */
export const TECH_ALERT_PERIOD: PeriodId = "1";

/** Google and Apple windows that closed sooner than this did not wait for the person. */
export const QUICK_CLOSE_MS = 1500;

export type TechQuery = { period: PeriodId };

export function readTechQuery(params: SearchParamsRecord): TechQuery {
  return { period: readChoice(params.okres, PERIODS, DEFAULT_TECH_PERIOD) };
}

export function techHref(query: TechQuery, changes: Partial<TechQuery> = {}): string {
  const next = { ...query, ...changes };
  return hrefWith(ADMIN_TECH, { okres: next.period === DEFAULT_TECH_PERIOD ? null : next.period });
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The start of the period, `period` days before now. */
export function techSince(now: Date, period: PeriodId): Date {
  return new Date(now.getTime() - Number(period) * DAY_MS);
}

/** "2026-12-08 07:05:00", in UTC, as the PostHog query reads it. */
export function hogQLTime(at: Date): string {
  return at.toISOString().slice(0, 19).replace("T", " ");
}

/** "6 XII, 13:15" in Warsaw. */
export function whenLabel(at: Date | null): string {
  return at ? `${dayShort(warsawDay(at))}, ${warsawTime(at)}` : "";
}

/** One group of events as features/admin/technika.ts gets it from PostHog. */
export type TechRow = {
  /** "issue": something that failed; "step": a count for the sign-in steps and notifications. */
  part: "issue" | "step";
  event: string;
  /** The sign-in method, the AI source, the store, the step: what the event says. */
  kind: string;
  /** The code the app, Clerk or a store sent, cut to 60 characters. */
  code: string;
  /**
   * Why a Google or Apple window gave no account, from 1.0.11 (`browser_cancel`,
   * `not_ready`, `sign_up_missing_requirements`…); "" for older apps and other events.
   */
  reason: string;
  /** "iOS", "Android", or "" for the server. */
  os: string;
  /** Sent from the USA: store reviewers and Google Play's test robots. */
  us: boolean;
  /** Of `events`: Google and Apple windows closed sooner than QUICK_CLOSE_MS, or untimed (1.0.10). */
  quick: number;
  events: number;
  /** Different PostHog people: in practice phones. */
  people: number;
  last: Date | null;
};

/** The columns of the query, in any order. */
export const TECH_COLUMNS = [
  "part",
  "event",
  "kind",
  "code",
  "reason",
  "os",
  "us",
  "quick",
  "events",
  "people",
  "last",
] as const;

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function count(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return Math.floor(value);
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return 0;
}

function time(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? null : at;
}

/** Rows by column name. Null when a column is missing: the query and the code disagree. */
export function readTechRows(columns: readonly string[], rows: readonly unknown[][]): TechRow[] | null {
  const index = new Map(columns.map((name, position) => [name, position]));
  if (TECH_COLUMNS.some((name) => !index.has(name))) return null;
  const cell = (row: readonly unknown[], name: (typeof TECH_COLUMNS)[number]) => row[index.get(name)!];

  const out: TechRow[] = [];
  for (const row of rows) {
    const part = cell(row, "part");
    if (part !== "issue" && part !== "step") continue;
    const us = cell(row, "us");
    out.push({
      part,
      event: text(cell(row, "event")),
      kind: text(cell(row, "kind")),
      code: text(cell(row, "code")),
      reason: text(cell(row, "reason")),
      os: text(cell(row, "os")),
      us: us === 1 || us === true || us === "1",
      quick: count(cell(row, "quick")),
      events: count(cell(row, "events")),
      people: count(cell(row, "people")),
      last: time(cell(row, "last")),
    });
  }
  return out;
}

export type TechArea = "signIn" | "push" | "ai" | "billing";

export const TECH_AREA_LABEL: Record<TechArea, string> = {
  signIn: "Logowanie",
  push: "Powiadomienia",
  ai: "AI",
  billing: "Zakupy",
};

/** What a flagged line adds to the alert sentence. */
type AlertGroup =
  | { kind: "signIn"; method: string }
  | { kind: "push" }
  | { kind: "ai" }
  | { kind: "purchase" }
  | { kind: "restore" };

export type TechIssue = {
  key: string;
  event: string;
  /** Sent from the USA (see TechRow.us). */
  us: boolean;
  area: TechArea;
  /** "Google: okno zamknęło się bez konta". */
  what: string;
  /** "iPhone, poza USA". */
  where: string;
  /** The code as sent, "" when none. */
  code: string;
  /** Why, from 1.0.11 (see TechRow.reason), "" when none. */
  reason: string;
  events: number;
  people: number;
  last: Date | null;
  /** Events that need a look: failures that do not depend on the person. */
  toCheck: number;
  alert: AlertGroup | null;
};

const METHOD_NAME: Record<string, string> = { google: "Google", apple: "Apple", email: "E-mail" };
const PHONE_NAME: Record<string, string> = { ios: "iPhone", android: "Android" };
const STORE_NAME: Record<string, string> = { apple: "App Store", google: "Google Play", stripe: "Stripe" };
const PASSWORD_STEP: Record<string, string> = {
  email: "krok e-maila",
  code: "krok kodu",
  password: "krok hasła",
  resend: "ponowny kod",
  oauth: "konto Google lub Apple",
};

function phone(os: string): string {
  return PHONE_NAME[os.toLowerCase()] ?? os;
}

function joined(...parts: string[]): string {
  return parts.filter(Boolean).join(", ");
}

function signInWhat(method: string, code: string): string {
  if (code === "oauth_no_session") return `${method}: okno zamknęło się bez konta`;
  if (code === "form_code_incorrect") return `${method}: zły kod z wiadomości`;
  if (code === "incomplete") return `${method}: Clerk chciał jeszcze jednego kroku`;
  return `${method}: nie udało się`;
}

type IssueFacts = Pick<TechIssue, "area" | "what" | "where"> & {
  toCheck: number;
  alert: AlertGroup | null;
};

/** What the row means, or null for an event this page does not list. */
function issueFacts(row: TechRow): IssueFacts | null {
  const where = row.us ? "USA" : "poza USA";
  switch (row.event) {
    case "sign_up_failed": {
      const method = METHOD_NAME[row.kind] ?? (row.kind || "Logowanie");
      // The owner's PostHog alert (7 XII) asks the same: outside the USA, closed at once.
      const flagged = row.code === "oauth_no_session" && !row.us ? row.quick : 0;
      return {
        area: "signIn",
        what: signInWhat(method, row.code),
        where: joined(phone(row.os), where),
        toCheck: flagged,
        alert: flagged > 0 ? { kind: "signIn", method } : null,
      };
    }
    case "forgot_password_failed":
      return {
        area: "signIn",
        what: "Nowe hasło: nie udało się",
        where: joined(phone(row.os), PASSWORD_STEP[row.kind] ?? row.kind, where),
        toCheck: 0,
        alert: null,
      };
    case "push_registered":
      return {
        area: "push",
        what: "Telefon nie zapisał się na powiadomienia",
        where: joined(phone(row.os), row.kind && `etap ${row.kind}`),
        toCheck: row.events,
        alert: { kind: "push" },
      };
    case "ai_model_completed":
      return row.kind === "failed"
        ? {
            area: "ai",
            what: "Model AI nie odpowiedział",
            where: "serwer",
            toCheck: row.events,
            alert: { kind: "ai" },
          }
        : { area: "ai", what: "Zadziałał zapasowy model AI", where: "serwer", toCheck: 0, alert: null };
    case "ai_import_failed":
      return {
        area: "ai",
        what: "Lista z AI nie powstała",
        where: joined(phone(row.os), AI_SOURCE_NAME[row.kind] ?? row.kind),
        toCheck: 0,
        alert: null,
      };
    case "meal_proposal_failed":
      return {
        area: "ai",
        what: "Propozycja dań nie powstała",
        where: phone(row.os),
        toCheck: 0,
        alert: null,
      };
    case "billing_purchase_failed":
      return {
        area: "billing",
        what: "Zakup Premium nie udał się",
        where: joined(STORE_NAME[row.kind] ?? row.kind, phone(row.os)),
        toCheck: row.events,
        alert: { kind: "purchase" },
      };
    case "billing_restore_failed":
      return {
        area: "billing",
        what: "Przywracanie zakupu nie udało się",
        where: joined(STORE_NAME[row.kind] ?? row.kind, phone(row.os)),
        toCheck: row.events,
        alert: { kind: "restore" },
      };
    default:
      return null;
  }
}

/** The failures, first those to check, then the newest. */
export function techIssues(rows: readonly TechRow[]): TechIssue[] {
  const issues: TechIssue[] = [];
  for (const row of rows) {
    if (row.part !== "issue" || row.events === 0) continue;
    const facts = issueFacts(row);
    if (!facts) continue;
    issues.push({
      key: [row.event, row.kind, row.code, row.reason, row.os, row.us ? "us" : ""].join("|"),
      event: row.event,
      us: row.us,
      ...facts,
      code: row.code,
      reason: row.reason,
      events: row.events,
      people: row.people,
      last: row.last,
    });
  }
  return issues.sort(
    (a, b) =>
      b.toCheck - a.toCheck ||
      (b.last?.getTime() ?? 0) - (a.last?.getTime() ?? 0) ||
      b.events - a.events,
  );
}

export type TechTotals = {
  toCheck: number;
  signInFailed: number;
  /** Of signInFailed: outside the USA, so most likely real people. */
  signInAbroad: number;
  aiFailed: number;
  pushFailed: number;
  billingFailed: number;
};

export function techTotals(issues: readonly TechIssue[]): TechTotals {
  const totals: TechTotals = {
    toCheck: 0,
    signInFailed: 0,
    signInAbroad: 0,
    aiFailed: 0,
    pushFailed: 0,
    billingFailed: 0,
  };
  for (const issue of issues) {
    totals.toCheck += issue.toCheck;
    if (issue.event === "sign_up_failed") {
      totals.signInFailed += issue.events;
      if (!issue.us) totals.signInAbroad += issue.events;
    }
    if (issue.alert?.kind === "ai") totals.aiFailed += issue.events;
    if (issue.area === "push") totals.pushFailed += issue.events;
    if (issue.area === "billing") totals.billingFailed += issue.events;
  }
  return totals;
}

export type TechAlert = {
  count: number;
  /** "1 nieudane logowanie Google poza USA, 2 nieudane wywołania AI". */
  text: string;
};

/** What needs a look, in one sentence, or null when nothing does. */
export function techAlert(issues: readonly TechIssue[]): TechAlert | null {
  const methods: string[] = [];
  const sums = { signIn: 0, push: 0, ai: 0, purchase: 0, restore: 0 };
  for (const issue of issues) {
    if (!issue.alert || issue.toCheck === 0) continue;
    sums[issue.alert.kind] += issue.toCheck;
    if (issue.alert.kind === "signIn" && !methods.includes(issue.alert.method)) {
      methods.push(issue.alert.method);
    }
  }

  const parts: string[] = [];
  if (sums.signIn > 0) {
    const n = sums.signIn;
    const word = plural(n, "nieudane logowanie", "nieudane logowania", "nieudanych logowań");
    parts.push(`${n} ${word} ${methods.sort().join(" i ")} poza USA`);
  }
  if (sums.push > 0) {
    const n = sums.push;
    parts.push(`${n} ${plural(n, "nieudany zapis", "nieudane zapisy", "nieudanych zapisów")} na powiadomienia`);
  }
  if (sums.ai > 0) {
    const n = sums.ai;
    parts.push(`${n} ${plural(n, "nieudane wywołanie", "nieudane wywołania", "nieudanych wywołań")} AI`);
  }
  if (sums.purchase > 0) {
    const n = sums.purchase;
    parts.push(`${n} ${plural(n, "nieudany zakup", "nieudane zakupy", "nieudanych zakupów")} Premium`);
  }
  if (sums.restore > 0) {
    const n = sums.restore;
    const word = plural(n, "nieudane przywrócenie", "nieudane przywrócenia", "nieudanych przywróceń");
    parts.push(`${n} ${word} zakupu`);
  }

  const total = sums.signIn + sums.push + sums.ai + sums.purchase + sums.restore;
  return total > 0 ? { count: total, text: parts.join(", ") } : null;
}

/** "Do sprawdzenia: 3" for the menu and screen readers. */
export function alertLabel(alert: TechAlert): string {
  return `do sprawdzenia: ${alert.count}`;
}

export type TechStep = { key: string; label: string; people: number };

const SIGN_IN_STEPS: { event: string; label: string }[] = [
  { event: "auth_screen_viewed", label: "Ekran logowania" },
  { event: "sign_up_started", label: "Próba" },
  { event: "sign_up_failed", label: "Nieudana" },
  { event: "account_created", label: "Nowe konto" },
];

/** People on each step before an account, from the welcome screen to a new account. */
export function signInSteps(rows: readonly TechRow[]): TechStep[] {
  return SIGN_IN_STEPS.map(({ event, label }) => ({
    key: event,
    label,
    people: rows
      .filter((row) => row.part === "step" && row.event === event)
      .reduce((sum, row) => sum + row.people, 0),
  }));
}

/** PushDevice counts by platform, from the database. */
export type PushDeviceCount = { platform: string; active: number; turnedOff: number };

export type TechPush = {
  /** Phones with notifications on. */
  active: { android: number; ios: number; other: number };
  /** Turned off in the period: Expo said DeviceNotRegistered (the app removed, or notifications). */
  turnedOff: number;
  /** Phones that registered in the period, from PostHog. */
  registered: { android: number; ios: number };
  registerFailed: number;
  /** Notifications tapped in the period. */
  opened: number;
};

export function techPush(devices: readonly PushDeviceCount[], rows: readonly TechRow[]): TechPush {
  const push: TechPush = {
    active: { android: 0, ios: 0, other: 0 },
    turnedOff: 0,
    registered: { android: 0, ios: 0 },
    registerFailed: 0,
    opened: 0,
  };
  for (const device of devices) {
    const platform = device.platform.toLowerCase();
    const key = platform === "android" || platform === "ios" ? platform : "other";
    push.active[key] += device.active;
    push.turnedOff += device.turnedOff;
  }
  for (const row of rows) {
    if (row.part !== "step") continue;
    if (row.event === "push_registered" && row.kind === "ok") {
      const os = row.os.toLowerCase();
      if (os === "android" || os === "ios") push.registered[os] += row.people;
    }
    if (row.event === "push_registered" && row.kind === "failed") push.registerFailed += row.events;
    if (row.event === "push_opened") push.opened += row.events;
  }
  return push;
}

/** "Android 10, iPhone 4": the platforms that have any. */
export function phonesLabel(counts: { android: number; ios: number; other?: number }): string {
  const parts = [
    counts.android > 0 ? `Android ${counts.android}` : "",
    counts.ios > 0 ? `iPhone ${counts.ios}` : "",
    counts.other ? `inne ${counts.other}` : "",
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "brak";
}

/** Why PostHog numbers are missing, for the page and the card. */
export function postHogProblem(state: "off" | "error", detail = ""): string {
  if (state === "off") {
    return "PostHog nie jest podłączony: na serwerze brakuje POSTHOG_PERSONAL_API_KEY albo POSTHOG_PROJECT_ID.";
  }
  return `PostHog nie odpowiedział${detail ? ` (${detail})` : ""}. Spróbuj za kilka minut.`;
}
