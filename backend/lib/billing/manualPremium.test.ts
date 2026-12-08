import assert from "node:assert/strict";
import test from "node:test";

import {
  grantInForce,
  manualSubscriptionFields,
  MANUAL_FEATURE_SET,
  MANUAL_PRODUCT_ID,
  premiumSource,
  storeUpdateKeepsManual,
} from "./manualPremium.ts";

const NOW = new Date("2026-12-08T12:00:00.000Z");
const LATER = new Date("2027-01-08T22:59:59.999Z");
const EARLIER = new Date("2026-11-30T10:00:00.000Z");

test("a grant without an end is in force until taken back", () => {
  assert.equal(grantInForce({ endsAt: null, revokedAt: null }, NOW), true);
  assert.equal(grantInForce({ endsAt: null, revokedAt: EARLIER }, NOW), false);
});

test("a grant with an end is in force only before it", () => {
  assert.equal(grantInForce({ endsAt: LATER, revokedAt: null }, NOW), true);
  assert.equal(grantInForce({ endsAt: EARLIER, revokedAt: null }, NOW), false);
  assert.equal(grantInForce({ endsAt: NOW, revokedAt: null }, NOW), false);
});

test("manual Premium without an end is an active row with no purchase", () => {
  assert.deepEqual(manualSubscriptionFields(null), {
    status: "active",
    productId: MANUAL_PRODUCT_ID,
    featureSetAtPurchase: MANUAL_FEATURE_SET,
    billingOwnerUserId: null,
    activePurchaseId: null,
    currentPeriodEnd: null,
  });
});

test("manual Premium with an end is cancelled with that period end, so it ends by itself", () => {
  const fields = manualSubscriptionFields(LATER);
  assert.equal(fields.status, "cancelled");
  assert.equal(fields.currentPeriodEnd, LATER);
  assert.equal(fields.activePurchaseId, null);
  assert.equal(fields.billingOwnerUserId, null);
});

test("a store purchase that gives Premium always wins", () => {
  assert.equal(storeUpdateKeepsManual(true, true), false);
  assert.equal(storeUpdateKeepsManual(true, false), false);
});

test("a store purchase that gives no Premium leaves a grant in force in place", () => {
  assert.equal(storeUpdateKeepsManual(false, true), true);
  assert.equal(storeUpdateKeepsManual(false, false), false);
});

test("Premium given by hand is manual for the app, with or without an end", () => {
  assert.equal(
    premiumSource({ isPremium: true, activePurchaseId: null, grantInForce: true }),
    "manual",
  );
});

test("Premium from a purchase is store, even with a grant still in force", () => {
  assert.equal(
    premiumSource({ isPremium: true, activePurchaseId: "purchase-1", grantInForce: false }),
    "store",
  );
  assert.equal(
    premiumSource({ isPremium: true, activePurchaseId: "purchase-1", grantInForce: true }),
    "store",
  );
});

test("a row without a purchase and without a grant in force is not manual", () => {
  // A purchase deleted later leaves no activePurchaseId behind.
  assert.equal(
    premiumSource({ isPremium: true, activePurchaseId: null, grantInForce: false }),
    "store",
  );
});

test("a household on Free has no source", () => {
  // No subscription, a Stripe customer shell, or manual Premium past its end.
  assert.equal(
    premiumSource({ isPremium: false, activePurchaseId: null, grantInForce: false }),
    null,
  );
  // A purchase that ended.
  assert.equal(
    premiumSource({ isPremium: false, activePurchaseId: "purchase-1", grantInForce: false }),
    null,
  );
  // The subscription decides Premium, not the grant.
  assert.equal(
    premiumSource({ isPremium: false, activePurchaseId: null, grantInForce: true }),
    null,
  );
});
