/**
 * The person and household cards: what they say about use, the steps someone took in the
 * app, roles and invitations. Counts only, no list or product names. Labels are nouns, so
 * they say nothing about anyone's gender. Pure: no database, tests in cardRules.test.ts.
 */

import { AI_SOURCE_LABEL, AI_STATUS_LABEL, languageLabel, productsCount } from "./eventRules";
import { ADMIN_HOUSEHOLDS, ADMIN_PEOPLE } from "./paths";
import { addDays, dayShort, plural, warsawDay, type DayKey } from "./overviewRules";
import { bestPlan, dateLabel, PLAN_LABEL, planEndLabel, type PlanKind } from "./planRules";
import type { PersonRef } from "./premiumRules";
import { deviceLabel, lastSeenLabel, platformLabel } from "./presenceRules";

export function personHref(id: string): string {
  return `${ADMIN_PEOPLE}/${encodeURIComponent(id)}`;
}

export function householdHref(id: string): string {
  return `${ADMIN_HOUSEHOLDS}/${encodeURIComponent(id)}`;
}

/** Days of use counted on the person card, today included. */
export const ACTIVE_DAYS_WINDOW = 28;

export type PersonFacts = {
  id: string;
  email: string;
  displayName: string | null;
  lastNameInitial: string | null;
  accountTag: string;
  accountTagSetAt: Date | null;
  accountTagSetBy: PersonRef | null;
  /** platformRole ADMIN. */
  admin: boolean;
  locale: string | null;
  createdAt: Date;
  /** The newest sign of use, as in the "Ludzie" table. */
  lastActiveAt: Date | null;
  platform: string | null;
  version: string | null;
  /** The system of the first phone, else of the last request. */
  firstPlatform: string | null;
  lists: number;
  items: number;
  ai: number;
  finishedShopping: number;
  invitesSent: number;
  /** Warsaw days with use in the last 28, today included. */
  activeDays: number;
  /** The first day anyone's use was counted: days of use start with the admin panel. */
  activityDataSince: DayKey | null;
  firstList: { at: Date; items: number } | null;
  firstAi: { at: Date; source: string | null; items: number | null; status: string | null } | null;
  firstShopping: { at: Date; bought: number; total: number } | null;
};

export type PersonHome = {
  id: string;
  name: string;
  role: string;
  joinedAt: Date;
  createdAt: Date;
  members: number;
  lists: number;
  plan: PlanKind;
  planEnds: Date | null;
};

/** The household roles as the app names them. */
export function roleLabel(role: string): string {
  switch (role) {
    case "owner":
      return "Właściciel";
    case "admin":
      return "Admin";
    default:
      return "Członek";
  }
}

/** "3 osoby". */
export function peopleCount(n: number): string {
  return `${n} ${plural(n, "osoba", "osoby", "osób")}`;
}

export type InfoChip = {
  icon: "phone" | "calendar" | "clock" | "language" | "shield" | "people" | "star";
  text: string;
};

/** The chips under the name: phone and version, account age, last use, language. */
export function personChips(person: PersonFacts, now: Date): InfoChip[] {
  const chips: InfoChip[] = [];
  const device = deviceLabel(person.platform, person.version);
  if (device) chips.push({ icon: "phone", text: device });
  chips.push({ icon: "calendar", text: `Konto od ${dateLabel(person.createdAt, now)}` });
  chips.push({ icon: "clock", text: `Ostatnio ${lastSeenLabel(person.lastActiveAt, now)}` });
  const language = languageLabel(person.locale);
  if (language) chips.push({ icon: "language", text: language.replace(/^j/, "J") });
  if (person.admin) chips.push({ icon: "shield", text: "Dostęp do panelu" });
  return chips;
}

export type Stat = { label: string; value: string };

export function personStats(person: PersonFacts): Stat[] {
  return [
    { label: "Listy", value: String(person.lists) },
    { label: "Produkty", value: String(person.items) },
    { label: "Użycia AI", value: String(person.ai) },
    { label: "Zakończone zakupy", value: String(person.finishedShopping) },
    { label: `Dni z aplikacją, ${ACTIVE_DAYS_WINDOW} dni`, value: String(person.activeDays) },
  ];
}

/** Says when counting days of use began, while that is inside the window. */
export function activeDaysNote(since: DayKey | null, now: Date): string {
  const windowStart = addDays(warsawDay(now), -(ACTIVE_DAYS_WINDOW - 1));
  if (!since) return "Dni z aplikacją liczą się od pierwszego wejścia po wdrożeniu panelu.";
  return since > windowStart ? `Dni z aplikacją liczą się od ${dayShort(since)}.` : "";
}

/** "3 min po założeniu konta", "2 godz. po…", "4 dni po…". */
export function afterAccount(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  if (minutes < 1) return "od razu po założeniu konta";
  if (minutes < 60) return `${minutes} min po założeniu konta`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} godz. po założeniu konta`;
  const days = Math.floor(hours / 24);
  return `${days} ${plural(days, "dzień", "dni", "dni")} po założeniu konta`;
}

export type JourneyStep = { key: string; label: string; done: boolean; detail: string };

/** What the step is missing, in "Brakuje …". */
const MISSING: Record<string, string> = {
  lista: "pierwszej listy",
  ai: "użycia AI",
  zakupy: "zakończonych zakupów",
  domownik: "domownika",
  premium: "Premium",
};

/** Account, first list, first AI, first finished shopping, someone else at home, Premium. */
export function personJourney(
  person: PersonFacts,
  homes: readonly PersonHome[],
  now: Date,
): { steps: JourneyStep[]; summary: string } {
  const NOT_YET = "Jeszcze nie.";
  const firstPlatform = platformLabel(person.firstPlatform ?? person.platform);
  const steps: JourneyStep[] = [
    {
      key: "konto",
      label: "Konto",
      done: true,
      detail: [dateLabel(person.createdAt, now), firstPlatform].filter(Boolean).join(", "),
    },
  ];

  const list = person.firstList;
  steps.push({
    key: "lista",
    label: "Pierwsza lista",
    done: list !== null,
    detail: list
      ? [
          dateLabel(list.at, now),
          afterAccount(list.at.getTime() - person.createdAt.getTime()),
          productsCount(list.items),
        ].join(", ")
      : NOT_YET,
  });

  const ai = person.firstAi;
  steps.push({
    key: "ai",
    label: "Pierwsze użycie AI",
    done: ai !== null,
    detail: ai
      ? [
          dateLabel(ai.at, now),
          AI_SOURCE_LABEL[ai.source ?? ""] ?? "AI",
          ai.items === null ? null : productsCount(ai.items),
          AI_STATUS_LABEL[ai.status ?? ""],
        ]
          .filter(Boolean)
          .join(", ")
      : NOT_YET,
  });

  const shopping = person.firstShopping;
  steps.push({
    key: "zakupy",
    label: "Pierwsze zakończone zakupy",
    done: shopping !== null,
    detail: shopping
      ? `${dateLabel(shopping.at, now)}, ${shopping.bought} z ${shopping.total} kupione`
      : NOT_YET,
  });

  const shared = [...homes].sort((a, b) => b.members - a.members)[0];
  const hasHousemate = shared !== undefined && shared.members >= 2;
  steps.push({
    key: "domownik",
    label: "Domownik",
    done: hasHousemate,
    detail: hasHousemate
      ? `${shared.name}: ${peopleCount(shared.members)}`
      : person.invitesSent > 0
        ? `Jeszcze nie. Wysłane zaproszenia: ${person.invitesSent}.`
        : "Jeszcze nie. Bez wysłanych zaproszeń.",
  });

  const plan = bestPlan(homes.map((home) => home.plan));
  const premiumHome = homes.find((home) => home.plan === plan);
  steps.push({
    key: "premium",
    label: "Premium",
    done: plan !== "free",
    detail:
      plan !== "free" && premiumHome
        ? [`${PLAN_LABEL[plan]} w domu ${premiumHome.name}`, planEndLabel(plan, premiumHome.planEnds, now)]
            .filter(Boolean)
            .join(", ")
        : NOT_YET,
  });

  const missing = steps.filter((step) => !step.done).map((step) => MISSING[step.key] ?? step.label);
  const summary =
    missing.length === 0
      ? "Wszystkie kroki zrobione."
      : `Brakuje ${missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} i ${missing[missing.length - 1]}`}.`;
  return { steps, summary };
}

export type HouseholdMemberFacts = PersonRef & {
  accountTag: string;
  role: string;
  joinedAt: Date;
  lastActiveAt: Date | null;
  platform: string | null;
  version: string | null;
};

export type HouseholdFacts = {
  id: string;
  name: string;
  createdAt: Date;
  /** The home every account gets at sign-up. */
  automatic: boolean;
  creator: PersonRef | null;
  members: HouseholdMemberFacts[];
  lists: number;
  items: number;
  finishedShopping: number;
  ai: number;
  lastActiveAt: Date | null;
  invitations: { sent: number; accepted: number; waiting: number };
  plan: PlanKind;
  planEnds: Date | null;
};

export function householdStats(home: HouseholdFacts): Stat[] {
  return [
    { label: "Osoby", value: String(home.members.length) },
    { label: "Listy", value: String(home.lists) },
    { label: "Produkty", value: String(home.items) },
    { label: "Zakończone zakupy", value: String(home.finishedShopping) },
    { label: "Użycia AI", value: String(home.ai) },
  ];
}

/** The chips under a household name: people, last use, plan. */
export function householdChips(home: HouseholdFacts, now: Date): InfoChip[] {
  return [
    { icon: "people", text: peopleCount(home.members.length) },
    { icon: "clock", text: `Ostatnio ${lastSeenLabel(home.lastActiveAt, now)}` },
    { icon: "star", text: planLine(home.plan, home.planEnds, now) },
  ];
}

/** "Ręczne Premium, bez końca", "Okres próbny, do 29 XII" or "Free". */
export function planLine(plan: PlanKind, ends: Date | null, now: Date): string {
  const end = plan === "manual" && !ends ? "bez końca" : planEndLabel(plan, ends, now);
  return [PLAN_LABEL[plan], end].filter(Boolean).join(", ");
}

/** "3 wysłane, 1 przyjęte, 1 czeka" or "Brak". */
export function invitationsLabel(invitations: HouseholdFacts["invitations"]): string {
  if (invitations.sent === 0) return "Brak";
  const parts = [`${invitations.sent} ${plural(invitations.sent, "wysłane", "wysłane", "wysłanych")}`];
  if (invitations.accepted > 0) parts.push(`${invitations.accepted} przyjęte`);
  if (invitations.waiting > 0) parts.push(`${invitations.waiting} ${plural(invitations.waiting, "czeka", "czekają", "czeka")}`);
  return parts.join(", ");
}

/** "28 XI, przy zakładaniu konta" for the home every account gets, else "28 XI". */
export function householdStart(home: Pick<HouseholdFacts, "createdAt" | "automatic">, now: Date): string {
  const day = dateLabel(home.createdAt, now);
  return home.automatic ? `${day}, przy zakładaniu konta` : day;
}
