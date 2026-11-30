import assert from "node:assert/strict";
import test from "node:test";

import {
  purchaseInTrial,
  subscriptionChanges,
  type PurchaseState,
} from "./subscriptionChange.ts";

const MAY = new Date("2026-05-01T00:00:00.000Z");
const JUNE = new Date("2026-06-01T00:00:00.000Z");

function state(
  status: PurchaseState["status"],
  expiresAt: Date | null = MAY,
  inTrial = status === "trialing",
): PurchaseState {
  return { status, expiresAt, inTrial };
}

test("a new purchase is not a change (subscription_activated covers it)", () => {
  assert.deepEqual(subscriptionChanges(null, state("active")), []);
  assert.deepEqual(subscriptionChanges(null, state("trialing")), []);
});

test("renewal switched off: Google and Stripe say cancelled", () => {
  assert.deepEqual(subscriptionChanges(state("active"), state("cancelled")), [
    { event: "subscription_cancelled", inTrial: false },
  ]);
  assert.deepEqual(
    subscriptionChanges(state("trialing"), state("cancelled", MAY, true)),
    [{ event: "subscription_cancelled", inTrial: true }],
  );
});

test("renewal switched off: Apple stays active, the webhook says so", () => {
  assert.deepEqual(subscriptionChanges(state("active"), state("active")), []);
  assert.deepEqual(
    subscriptionChanges(state("active"), state("active"), {
      renewalTurnedOff: true,
    }),
    [{ event: "subscription_cancelled", inTrial: false }],
  );
  assert.deepEqual(
    subscriptionChanges(state("trialing"), state("trialing"), {
      renewalTurnedOff: true,
    }),
    [{ event: "subscription_cancelled", inTrial: true }],
  );
});

test("a repeated webhook or a sync after it sends nothing again", () => {
  assert.deepEqual(subscriptionChanges(state("cancelled"), state("cancelled")), []);
  assert.deepEqual(subscriptionChanges(state("expired"), state("expired")), []);
  assert.deepEqual(subscriptionChanges(state("active", JUNE), state("active", JUNE)), []);
});

test("expired after a cancellation or straight from a live subscription", () => {
  assert.deepEqual(subscriptionChanges(state("cancelled"), state("expired")), [
    { event: "subscription_expired", wasTrial: false, revoked: false },
  ]);
  assert.deepEqual(subscriptionChanges(state("trialing"), state("expired")), [
    { event: "subscription_expired", wasTrial: true, revoked: false },
  ]);
  assert.deepEqual(subscriptionChanges(state("past_due"), state("expired")), [
    { event: "subscription_expired", wasTrial: false, revoked: false },
  ]);
});

test("Stripe calls an ended subscription cancelled: the hint makes it expired", () => {
  assert.deepEqual(
    subscriptionChanges(state("cancelled"), state("cancelled"), { ended: true }),
    [{ event: "subscription_expired", wasTrial: false, revoked: false }],
  );
});

test("refunds, revocations and voided purchases are revoked", () => {
  assert.deepEqual(subscriptionChanges(state("active"), state("revoked")), [
    { event: "subscription_expired", wasTrial: false, revoked: true },
  ]);
  assert.deepEqual(
    subscriptionChanges(state("active"), state("expired"), { revoked: true }),
    [{ event: "subscription_expired", wasTrial: false, revoked: true }],
  );
});

test("a row that never ran does not expire: superseded, pending", () => {
  assert.deepEqual(subscriptionChanges(state("superseded"), state("expired")), []);
  assert.deepEqual(subscriptionChanges(state("pending"), state("expired")), []);
});

test("the trial becomes paid: converted, not renewed", () => {
  assert.deepEqual(subscriptionChanges(state("trialing", MAY), state("active", JUNE)), [
    { event: "subscription_converted" },
  ]);
  // Google keeps ACTIVE during the trial: the offer phase says it was one.
  assert.deepEqual(
    subscriptionChanges(state("active", MAY, true), state("active", JUNE, false)),
    [{ event: "subscription_converted" }],
  );
});

test("a paid period renews into the next one", () => {
  assert.deepEqual(subscriptionChanges(state("active", MAY), state("active", JUNE)), [
    { event: "subscription_renewed" },
  ]);
  assert.deepEqual(subscriptionChanges(state("past_due", MAY), state("active", JUNE)), [
    { event: "subscription_renewed" },
  ]);
});

test("a few hours more is not a renewal, nor is a restored cancellation", () => {
  const later = new Date(MAY.getTime() + 3 * 60 * 60 * 1000);
  assert.deepEqual(subscriptionChanges(state("active", MAY), state("active", later)), []);
  assert.deepEqual(subscriptionChanges(state("cancelled", MAY), state("active", MAY)), []);
});

test("trial: trialing status, Stripe raw status, Google offer phase", () => {
  assert.equal(
    purchaseInTrial({ providerId: "apple", status: "trialing", payload: {} }),
    true,
  );
  assert.equal(
    purchaseInTrial({ providerId: "apple", status: "active", payload: {} }),
    false,
  );
  assert.equal(
    purchaseInTrial({
      providerId: "stripe",
      status: "cancelled",
      payload: { status: "trialing", cancel_at_period_end: true },
    }),
    true,
  );
  assert.equal(
    purchaseInTrial({
      providerId: "google",
      status: "active",
      payload: { lineItems: [{ offerPhase: { freeTrial: {} } }] },
    }),
    true,
  );
  assert.equal(
    purchaseInTrial({
      providerId: "google",
      status: "active",
      payload: { lineItems: [{ offerPhase: { basePrice: {} } }] },
    }),
    false,
  );
  assert.equal(
    purchaseInTrial({ providerId: "google", status: "active", payload: null }),
    false,
  );
});
