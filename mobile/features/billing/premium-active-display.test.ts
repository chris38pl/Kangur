/**
 * Premium given by hand in the admin panel is not a cancelled store plan: with an end it is
 * "cancelled" on the server until then, and the screen must not say "Plan anulowany".
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { premiumActiveDisplay } from "./premium-active-display.ts";

const END = "2026-12-20T22:59:59.999Z";
const OLD_END = "2026-11-12T10:00:00.000Z";

describe("Premium given by hand", () => {
  it("with an end shows a neutral box with that end and no store actions", () => {
    assert.deepEqual(
      premiumActiveDisplay({
        billingStatus: "cancelled",
        currentPeriodEnd: END,
        premiumSource: "manual",
      }),
      { box: "manual", periodEnd: END, cancelAnytime: false, manage: false },
    );
  });

  it("without an end shows no box, also when an old store row left a period end", () => {
    for (const currentPeriodEnd of [null, OLD_END]) {
      assert.deepEqual(
        premiumActiveDisplay({
          billingStatus: "active",
          currentPeriodEnd,
          premiumSource: "manual",
        }),
        { box: null, periodEnd: null, cancelAnytime: false, manage: false },
      );
    }
  });
});

describe("a store plan looks as before", () => {
  it("a cancelled plan keeps the cancelled box and the manage button", () => {
    assert.deepEqual(
      premiumActiveDisplay({
        billingStatus: "cancelled",
        currentPeriodEnd: END,
        premiumSource: "store",
      }),
      { box: "cancelled", periodEnd: END, cancelAnytime: false, manage: true },
    );
  });

  it("a trial and a renewing plan can be cancelled any time", () => {
    assert.equal(
      premiumActiveDisplay({
        billingStatus: "trialing",
        currentPeriodEnd: END,
        premiumSource: "store",
      }).box,
      "trial",
    );
    assert.deepEqual(
      premiumActiveDisplay({
        billingStatus: "active",
        currentPeriodEnd: END,
        premiumSource: "store",
      }),
      { box: "renewal", periodEnd: END, cancelAnytime: true, manage: true },
    );
  });

  it("a server before 1.0.11 sends no source: the screen stays as it was", () => {
    assert.deepEqual(
      premiumActiveDisplay({
        billingStatus: "cancelled",
        currentPeriodEnd: END,
        premiumSource: null,
      }),
      { box: "cancelled", periodEnd: END, cancelAnytime: false, manage: true },
    );
    assert.equal(
      premiumActiveDisplay({
        billingStatus: "active",
        currentPeriodEnd: null,
        premiumSource: null,
      }).box,
      null,
    );
  });
});
