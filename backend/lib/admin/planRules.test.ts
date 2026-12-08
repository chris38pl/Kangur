import assert from "node:assert/strict";
import test from "node:test";

import {
  bestPlan,
  dateLabel,
  isTestPurchasePayload,
  PLAN_KINDS,
  PLAN_PARAM,
  planEnd,
  planEndLabel,
  planKind,
  readPlanParam,
  type PlanFacts,
} from "@/lib/admin/planRules";

const NOW = new Date("2026-12-08T09:00:00Z");
const LATER = new Date("2026-12-29T10:00:00Z");
const EARLIER = new Date("2026-11-12T10:00:00Z");

function sub(facts: Partial<PlanFacts>): PlanFacts {
  return {
    status: "active",
    activePurchaseId: "purchase-1",
    currentPeriodEnd: LATER,
    testPurchase: false,
    ...facts,
  };
}

test("plan: the app's Premium, split by where it came from", () => {
  assert.equal(planKind(null, NOW), "free");
  assert.equal(planKind(sub({}), NOW), "premium");
  assert.equal(planKind(sub({ status: "trialing" }), NOW), "trial");
  assert.equal(planKind(sub({ activePurchaseId: null, currentPeriodEnd: null }), NOW), "manual");
  assert.equal(planKind(sub({ testPurchase: true }), NOW), "sandbox");
  // The app keeps an active purchase Premium after its end (lib/premium.ts), so does the panel.
  assert.equal(planKind(sub({ testPurchase: true, currentPeriodEnd: EARLIER }), NOW), "sandbox");
  assert.equal(planKind(sub({ status: "cancelled" }), NOW), "premium");
  assert.equal(planKind(sub({ status: "cancelled", currentPeriodEnd: EARLIER }), NOW), "free");
  assert.equal(planKind(sub({ status: "past_due" }), NOW), "free");
});

test("a person's plan is the best of their households", () => {
  assert.equal(bestPlan([]), "free");
  assert.equal(bestPlan(["free", "manual", "trial"]), "trial");
  assert.equal(bestPlan(["sandbox", "free"]), "sandbox");
  assert.equal(bestPlan(["manual", "premium"]), "premium");
});

test("test purchases: Apple Sandbox and Google license testers", () => {
  assert.equal(isTestPurchasePayload({ environment: "Sandbox", transaction: {} }), true);
  assert.equal(isTestPurchasePayload({ environment: "Production" }), false);
  assert.equal(isTestPurchasePayload({ testPurchase: {} }), true);
  assert.equal(isTestPurchasePayload(null), false);
  assert.equal(isTestPurchasePayload([1]), false);
});

test("plan end: the store period, or the manual subscription's own end", () => {
  assert.deepEqual(planEnd("premium", sub({})), LATER);
  assert.deepEqual(planEnd("trial", sub({ status: "trialing" })), LATER);
  // Manual and active has no end, even with an old store date left in the row.
  assert.equal(planEnd("manual", sub({ activePurchaseId: null, currentPeriodEnd: EARLIER })), null);
  assert.deepEqual(planEnd("manual", sub({ activePurchaseId: null, status: "cancelled" })), LATER);
  assert.equal(planEnd("free", sub({ status: "cancelled", currentPeriodEnd: EARLIER })), null);
  assert.equal(planEnd("free", null), null);
});

test("plan end and dates", () => {
  assert.equal(planEndLabel("trial", LATER, NOW), "do 29 XII");
  assert.equal(planEndLabel("sandbox", EARLIER, NOW), "termin minął 12 XI");
  assert.equal(planEndLabel("premium", new Date("2027-01-06T10:00:00Z"), NOW), "do 6 I 2027");
  assert.equal(planEndLabel("manual", null, NOW), "");
  assert.equal(planEndLabel("free", LATER, NOW), "");
  assert.equal(dateLabel(new Date("2025-03-01T10:00:00Z"), NOW), "1 III 2025");
  // 23:30 UTC on 7 XII is already 8 XII in Warsaw.
  assert.equal(dateLabel(new Date("2026-12-07T23:30:00Z"), NOW), "8 XII");
});

test("plan values in links read back", () => {
  for (const kind of PLAN_KINDS) assert.equal(readPlanParam(PLAN_PARAM[kind]), kind);
  assert.equal(readPlanParam("gold"), null);
  assert.equal(readPlanParam(undefined), null);
});
