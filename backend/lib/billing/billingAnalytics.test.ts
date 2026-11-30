/**
 * trackBillingApply against the analytics sink: what reaches PostHog after a
 * committed purchase write, under which distinct id. No database, no PostHog.
 *
 *   pnpm test:analytics
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import { captureEventsForTests, type CapturedEvent } from "@/lib/analytics";
import { trackBillingApply } from "@/lib/billing/billingAnalytics";

const MAY = new Date("2026-05-01T00:00:00.000Z");
const JUNE = new Date("2026-06-01T00:00:00.000Z");

let events: CapturedEvent[] = [];
let stop: () => void = () => {};

beforeEach(() => {
  events = [];
  stop = captureEventsForTests((event) => events.push(event));
});
afterEach(() => stop());

test("every write still sends billing_apply_completed under the workspace", () => {
  trackBillingApply({
    provider: "google",
    workspaceId: "ws_1",
    userId: "user_1",
    result: {
      productId: "PREMIUM_MONTHLY",
      status: "active",
      previous: { status: "active", expiresAt: JUNE, inTrial: false },
      next: { status: "active", expiresAt: JUNE, inTrial: false },
    },
  });
  assert.deepEqual(
    events.map((e) => [e.event, e.distinctId]),
    [["billing_apply_completed", "ws_1"]],
  );
  assert.equal(events[0]!.properties.schemaVersion, 1);
});

test("a change goes to the buyer with provider, product and status", () => {
  trackBillingApply({
    provider: "apple",
    workspaceId: "ws_1",
    userId: "user_1",
    result: {
      productId: "PREMIUM_YEARLY",
      status: "active",
      previous: { status: "trialing", expiresAt: MAY, inTrial: true },
      next: { status: "active", expiresAt: JUNE, inTrial: false },
    },
  });
  const converted = events.find((e) => e.event === "subscription_converted");
  assert.ok(converted);
  assert.equal(converted.distinctId, "user_1");
  assert.equal(converted.properties.workspace_id, "ws_1");
  assert.equal(converted.properties.provider, "apple");
  assert.equal(converted.properties.product_id, "PREMIUM_YEARLY");
  assert.equal(converted.properties.status, "active");
});

test("cancelled carries in_trial, expired carries was_trial and revoked", () => {
  trackBillingApply({
    provider: "apple",
    workspaceId: "ws_1",
    userId: "user_1",
    result: {
      productId: "PREMIUM_MONTHLY",
      status: "trialing",
      previous: { status: "trialing", expiresAt: MAY, inTrial: true },
      next: { status: "trialing", expiresAt: MAY, inTrial: true },
    },
    hint: { renewalTurnedOff: true },
  });
  trackBillingApply({
    provider: "google",
    workspaceId: "ws_1",
    userId: "user_1",
    result: {
      productId: "PREMIUM_MONTHLY",
      status: "revoked",
      previous: { status: "active", expiresAt: JUNE, inTrial: false },
      next: { status: "revoked", expiresAt: JUNE, inTrial: false },
    },
    hint: { revoked: true },
  });
  const cancelled = events.find((e) => e.event === "subscription_cancelled");
  const expired = events.find((e) => e.event === "subscription_expired");
  assert.equal(cancelled?.properties.in_trial, true);
  assert.equal(expired?.properties.was_trial, false);
  assert.equal(expired?.properties.revoked, true);
});

test("a renewal is subscription_renewed", () => {
  trackBillingApply({
    provider: "stripe",
    workspaceId: "ws_1",
    userId: "user_1",
    result: {
      productId: "PREMIUM_MONTHLY",
      status: "active",
      previous: { status: "active", expiresAt: MAY, inTrial: false },
      next: { status: "active", expiresAt: JUNE, inTrial: false },
    },
  });
  assert.deepEqual(
    events.map((e) => e.event),
    ["billing_apply_completed", "subscription_renewed"],
  );
});
