/**
 * Manual Premium and account tags in the admin panel: terms and end dates, when a grant is
 * refused, what the Premium card says and the history of a household's plan. Pure: no
 * database, tests in premiumRules.test.ts.
 */

import { grantInForce } from "@/lib/billing/manualPremium";

import { eventWhen, purchaseSummary } from "./eventRules";
import { addDays, warsawDay, type DayKey } from "./overviewRules";
import { dateLabel, planEndLabel, type PlanKind } from "./planRules";
import { personName } from "./presenceRules";

export const GRANT_TERMS = ["1", "3", "bez"] as const;
export type GrantTerm = (typeof GRANT_TERMS)[number];

export const GRANT_TERM_LABEL: Record<GrantTerm, string> = {
  "1": "1 miesiąc",
  "3": "3 miesiące",
  bez: "Bez końca",
};

const TERM_MONTHS: Record<GrantTerm, number | null> = { "1": 1, "3": 3, bez: null };

export function readGrantTerm(value: unknown): GrantTerm | null {
  return GRANT_TERMS.find((term) => term === value) ?? null;
}

/** The same date `months` later; a day the month lacks becomes its last day. */
export function addMonths(day: DayKey, months: number): DayKey {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const index = year * 12 + (month - 1) + months;
  const nextYear = Math.floor(index / 12);
  const nextMonth = index - nextYear * 12;
  const lastDate = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${nextYear}-${pad(nextMonth + 1)}-${pad(Math.min(date, lastDate))}`;
}

/** The midnight that starts a Warsaw day, as an instant. */
export function warsawDayStart(day: DayKey): Date {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const utcMidnight = Date.UTC(year, month - 1, date);
  for (const hours of [1, 2]) {
    const candidate = new Date(utcMidnight - hours * 3_600_000);
    const before = new Date(candidate.getTime() - 1);
    if (warsawDay(candidate) === day && warsawDay(before) !== day) return candidate;
  }
  return new Date(utcMidnight);
}

/**
 * When Premium given for a term ends: the last moment of the same Warsaw date one or three
 * months on, so "do 8 I" covers all of 8 January. Null: no end.
 */
export function grantEndsAt(term: GrantTerm, now: Date): Date | null {
  const months = TERM_MONTHS[term];
  if (months === null) return null;
  const lastDay = addMonths(warsawDay(now), months);
  return new Date(warsawDayStart(addDays(lastDay, 1)).getTime() - 1);
}

/** "do 8 I 2027" or "bez końca". */
export function grantEndLabel(endsAt: Date | null, now: Date): string {
  return endsAt ? `do ${dateLabel(endsAt, now)}` : "bez końca";
}

/** "Premium do 8 I 2027." for each choice, under "Na jak długo". */
export function termEndSentences(now: Date): Record<GrantTerm, string> {
  const sentence = (term: GrantTerm) => `Premium ${grantEndLabel(grantEndsAt(term, now), now)}.`;
  return { "1": sentence("1"), "3": sentence("3"), bez: sentence("bez") };
}

export const NOTE_MAX_LENGTH = 200;

/** The note as typed, on one line, 200 characters at most. Empty means none. */
export function cleanNote(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const note = [...value.replace(/\s+/g, " ").trim()].slice(0, NOTE_MAX_LENGTH).join("").trim();
  return note === "" ? null : note;
}

/** Store kinds: a household has one subscription at a time. */
const STORE_PLANS: ReadonlySet<PlanKind> = new Set(["premium", "trial", "sandbox"]);

/** A store plan after a colon: "Dom ma Premium ze sklepu: okres próbny do 29 XII." */
const STORE_PLAN_IN_SENTENCE: Partial<Record<PlanKind, string>> = {
  premium: "Premium",
  trial: "okres próbny",
  sandbox: "Sandbox",
};

export type GrantRefusal = "already" | "store";

/**
 * Why "Przyznaj Premium" cannot run now, or null when it can. A grant in force on a household
 * the app sees as Free lost its subscription (a store purchase ran out with no update from
 * the store): granting again repairs it.
 */
export function grantRefusal(plan: PlanKind, manualInForce: boolean): GrantRefusal | null {
  if (manualInForce && plan !== "free") return "already";
  if (STORE_PLANS.has(plan)) return "store";
  return null;
}

/** Revoking ends a grant in force, or a manual subscription written without one. */
export function canRevoke(plan: PlanKind, manualInForce: boolean): boolean {
  return manualInForce || plan === "manual";
}

export const PREMIUM_MESSAGE = {
  granted: "Premium przyznane. Domownicy zobaczą je po odświeżeniu aplikacji.",
  revoked: "Premium odebrane. Dom wrócił do planu Free.",
  revokedStore: "Ręczne Premium odebrane. Dom dalej ma Premium ze sklepu.",
  already: "Ten dom ma już ręczne Premium.",
  store: "Ten dom ma Premium ze sklepu. Ręczne przyznasz, gdy tamto się skończy.",
  nothingToRevoke: "Ten dom nie ma ręcznego Premium.",
  missing: "Nie ma już tego domu.",
  badTerm: "Wybierz, na jak długo.",
} as const;

/** What a panel form shows after it runs. */
export type ActionState = { status: "idle" | "ok" | "error"; message: string };

export const IDLE: ActionState = { status: "idle", message: "" };

export type PersonRef = {
  id: string;
  email: string;
  displayName: string | null;
  lastNameInitial: string | null;
};

export type GrantRecord = {
  id: string;
  createdAt: Date;
  endsAt: Date | null;
  note: string | null;
  revokedAt: Date | null;
  /** Null for grants written in SQL before the panel. */
  grantedBy: PersonRef | null;
  /** Who granted it when no panel account did ("Claude Code"). */
  grantedByName: string | null;
  revokedBy: PersonRef | null;
};

/** The person who granted it, the name written with it, or null when nobody is known. */
function granterName(grant: GrantRecord): string | null {
  if (grant.grantedBy) return personName(grant.grantedBy);
  return grant.grantedByName?.trim() || null;
}

/** The newest grant still in force, if any. */
export function grantNowInForce(grants: readonly GrantRecord[], now: Date): GrantRecord | null {
  return (
    [...grants]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .find((grant) => grantInForce(grant, now)) ?? null
  );
}

export type PremiumPanel =
  /** No Premium: the form, with a note when a grant in force no longer works. */
  | { kind: "form"; text?: string }
  /** Premium from a store: the form is off and says why. */
  | { kind: "store"; text: string }
  /** Premium given by hand: what it is, and "Odbierz Premium". */
  | { kind: "manual"; title: string; detail: string }
  /** A grant in force behind a store purchase that gives Premium now. */
  | { kind: "waiting"; title: string; detail: string };

/** A full stop, unless the text already ends a sentence ("Ola K."). */
function withStop(text: string): string {
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}

/** "Przyznane 3 XII, Ola K. Notatka: za opinie." */
function grantDetail(grant: GrantRecord, now: Date): string {
  const by = granterName(grant) ?? "przed panelem";
  const base = withStop(`Przyznane ${dateLabel(grant.createdAt, now)}, ${by}`);
  return grant.note ? `${base} Notatka: ${withStop(grant.note)}` : base;
}

/** What the Premium card of a household shows. */
export function premiumPanel(
  home: { name: string; plan: PlanKind; planEnds: Date | null; grants: readonly GrantRecord[] },
  now: Date,
): PremiumPanel {
  const grant = grantNowInForce(home.grants, now);
  if (STORE_PLANS.has(home.plan)) {
    const plan = [STORE_PLAN_IN_SENTENCE[home.plan], planEndLabel(home.plan, home.planEnds, now)]
      .filter(Boolean)
      .join(" ");
    if (grant) {
      return {
        kind: "waiting",
        title: `Teraz działa Premium ze sklepu: ${plan}.`,
        detail: `Ręczne Premium ${grantEndLabel(grant.endsAt, now)} wróci, gdy zakup się skończy. ${grantDetail(grant, now)}`,
      };
    }
    return {
      kind: "store",
      text: `Dom ma Premium ze sklepu: ${plan}. Ręczne przyznasz, gdy tamto się skończy.`,
    };
  }
  if (grant && home.plan === "free") {
    return {
      kind: "form",
      text: `Ręczne Premium ${grantEndLabel(grant.endsAt, now)} nie działa w aplikacji, bo subskrypcja domu wygasła. Przyznaj je jeszcze raz. ${grantDetail(grant, now)}`,
    };
  }
  if (grant) {
    return {
      kind: "manual",
      title: `${home.name} ma Premium ${grantEndLabel(grant.endsAt, now)}.`,
      detail: grantDetail(grant, now),
    };
  }
  if (home.plan === "manual") {
    return {
      kind: "manual",
      title: `${home.name} ma Premium ${grantEndLabel(home.planEnds, now)}.`,
      detail: "Wpisane w bazie bez historii przyznania.",
    };
  }
  return { kind: "form" };
}

export type PurchaseRecord = {
  id: string;
  createdAt: Date;
  provider: string;
  productId: string;
  status: string;
  expiresAt: Date | null;
  test: boolean;
  buyer: PersonRef | null;
};

export type HistoryEntry = {
  key: string;
  at: Date;
  when: string;
  what: string;
  note: string;
  who: string;
  whoId: string | null;
};

/** Grants, their ends, store purchases and the household's start, newest first. */
export function premiumHistory(
  home: {
    createdAt: Date;
    creator: PersonRef | null;
    grants: readonly GrantRecord[];
    purchases: readonly PurchaseRecord[];
  },
  now: Date,
): HistoryEntry[] {
  const entries: Omit<HistoryEntry, "when">[] = [];
  const by = (person: PersonRef | null) => ({
    who: person ? personName(person) : "",
    whoId: person?.id ?? null,
  });

  for (const grant of home.grants) {
    entries.push({
      key: `grant:${grant.id}`,
      at: grant.createdAt,
      what: `Ręczne Premium, ${grantEndLabel(grant.endsAt, now)}`,
      note: grant.note ? `Notatka: ${grant.note}` : grant.grantedBy ? "" : "Wpisane przed panelem",
      ...by(grant.grantedBy),
      ...(grant.grantedBy ? {} : { who: granterName(grant) ?? "" }),
    });
    if (grant.revokedAt) {
      entries.push({
        key: `revoke:${grant.id}`,
        at: grant.revokedAt,
        what: "Ręczne Premium odebrane",
        note: "",
        ...by(grant.revokedBy),
      });
    } else if (grant.endsAt && grant.endsAt <= now) {
      entries.push({
        key: `end:${grant.id}`,
        at: grant.endsAt,
        what: "Ręczne Premium skończyło się",
        note: "",
        who: "",
        whoId: null,
      });
    }
  }

  for (const purchase of home.purchases) {
    if (purchase.status === "pending") continue;
    const { label, detail } = purchaseSummary(
      {
        provider: purchase.provider,
        productId: purchase.productId,
        status: purchase.status,
        expiresAt: purchase.expiresAt,
        test: purchase.test,
      },
      now,
    );
    entries.push({ key: `buy:${purchase.id}`, at: purchase.createdAt, what: label, note: detail, ...by(purchase.buyer) });
  }

  entries.push({ key: "home", at: home.createdAt, what: "Dom założony", note: "", ...by(home.creator) });

  return entries
    .sort((a, b) => b.at.getTime() - a.at.getTime() || (a.key < b.key ? 1 : -1))
    .map((entry) => ({ ...entry, when: eventWhen(entry.at, now) }));
}

export const ACCOUNT_TAGS = ["regular", "own", "test", "store_review"] as const;
export type AccountTagValue = (typeof ACCOUNT_TAGS)[number];

export const ACCOUNT_TAG_CHOICE: Record<AccountTagValue, { label: string; help: string }> = {
  regular: { label: "Zwykłe", help: "Zwykłe konto. Liczy się do liczb w panelu." },
  own: { label: "Moje", help: "Twoje konto. Panel nie liczy go do liczb." },
  test: { label: "Test", help: "Konto testowe. Panel nie liczy go do liczb." },
  store_review: {
    label: "Recenzja sklepu",
    help: "Konto dla recenzentów Apple i Google. Panel nie liczy go do liczb.",
  },
};

export const TAG_MESSAGE = {
  saved: "Zapisane.",
  missing: "Nie ma już tego konta.",
  badTag: "Wybierz, jakie to konto.",
} as const;

export function readAccountTag(value: unknown): AccountTagValue | null {
  return ACCOUNT_TAGS.find((tag) => tag === value) ?? null;
}

/** "Zmienione 3 XII przez Admin." or "" when nobody changed it in the panel. */
export function tagChangeSentence(
  setAt: Date | null,
  setBy: PersonRef | null,
  now: Date,
): string {
  if (!setAt) return "";
  const by = setBy ? `, ${personName(setBy)}` : "";
  return withStop(`Zmienione ${dateLabel(setAt, now)}${by}`);
}
