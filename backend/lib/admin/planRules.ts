/**
 * The plan the admin panel shows for a household and a person. Pure: no database, tests
 * in planRules.test.ts.
 */

import { dayShort, warsawDay } from "./overviewRules";

/**
 * premium: paid through a store. trial: a store trial. manual: given by hand (no purchase).
 * sandbox: an Apple Sandbox or Google test purchase. Manual and sandbox do not count toward
 * the paid goal.
 */
export type PlanKind = "premium" | "trial" | "manual" | "sandbox" | "free";

export const PLAN_KINDS: readonly PlanKind[] = ["premium", "trial", "manual", "sandbox", "free"];

export const PLAN_LABEL: Record<PlanKind, string> = {
  premium: "Premium",
  trial: "Okres próbny",
  manual: "Ręczne Premium",
  sandbox: "Sandbox",
  free: "Free",
};

/** Higher is better: a person's plan is the best one of their households. */
export const PLAN_RANK: Record<PlanKind, number> = {
  premium: 4,
  trial: 3,
  manual: 2,
  sandbox: 1,
  free: 0,
};

/** `?plan=` values in the panel's links. */
export const PLAN_PARAM: Record<PlanKind, string> = {
  premium: "premium",
  trial: "proba",
  manual: "reczne",
  sandbox: "sandbox",
  free: "free",
};

export function readPlanParam(value: string | string[] | undefined): PlanKind | null {
  const v = Array.isArray(value) ? value[0] : value;
  return PLAN_KINDS.find((kind) => PLAN_PARAM[kind] === v) ?? null;
}

export type PlanFacts = {
  status: string;
  activePurchaseId: string | null;
  currentPeriodEnd: Date | null;
  /** The active purchase came from Apple Sandbox or a Google test account. */
  testPurchase: boolean;
};

/**
 * Premium exactly as the app gives it (lib/premium.ts: active, trialing, or cancelled before
 * the period ends), split by where it came from.
 */
export function planKind(subscription: PlanFacts | null, now: Date): PlanKind {
  if (!subscription) return "free";
  const { status, currentPeriodEnd } = subscription;
  const premium =
    status === "active" ||
    status === "trialing" ||
    (status === "cancelled" && currentPeriodEnd !== null && currentPeriodEnd > now);
  if (!premium) return "free";
  if (!subscription.activePurchaseId) return "manual";
  if (subscription.testPurchase) return "sandbox";
  return status === "trialing" ? "trial" : "premium";
}

/**
 * When a household's Premium ends, read the way lib/premium.ts reads it. A store plan has its
 * period end (the renewal or the last day). Manual Premium ends only when its subscription is
 * cancelled with a period end; an active one has no end, whatever an old store row left in
 * currentPeriodEnd.
 */
export function planEnd(plan: PlanKind, subscription: PlanFacts | null): Date | null {
  if (!subscription || plan === "free") return null;
  if (plan === "manual") {
    return subscription.status === "cancelled" ? subscription.currentPeriodEnd : null;
  }
  return subscription.currentPeriodEnd;
}

export function bestPlan(plans: readonly PlanKind[]): PlanKind {
  return plans.reduce<PlanKind>(
    (best, plan) => (PLAN_RANK[plan] > PLAN_RANK[best] ? plan : best),
    "free",
  );
}

/**
 * Apple writes the environment into the purchase payload (lib/billing/providers/apple.ts);
 * Google's subscription response has `testPurchase` for license testers. The SQL in
 * features/admin/plan.ts checks the same two fields.
 */
export function isTestPurchasePayload(payload: unknown): boolean {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  const record = payload as Record<string, unknown>;
  return record.environment === "Sandbox" || record.testPurchase != null;
}

/** "7 XII", with the year when it is not this year: "7 XII 2025". */
export function dateLabel(at: Date, now: Date): string {
  const day = warsawDay(at);
  const label = dayShort(day);
  return day.slice(0, 4) === warsawDay(now).slice(0, 4) ? label : `${label} ${day.slice(0, 4)}`;
}

/**
 * "do 29 XII", "termin minął 12 XI" (the app keeps an active status after the end, see
 * lib/premium.ts), or "" when the plan has no end.
 */
export function planEndLabel(plan: PlanKind, ends: Date | null, now: Date): string {
  if (plan === "free" || !ends) return "";
  const label = dateLabel(ends, now);
  return ends > now ? `do ${label}` : `termin minął ${label}`;
}
