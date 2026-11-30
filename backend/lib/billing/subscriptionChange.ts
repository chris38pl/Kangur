import type { BillingPurchaseStatus } from "@prisma/client";

/**
 * What a write of one store purchase changed, for analytics: cancelled, expired,
 * trial converted to paid, renewed. Pure (no Prisma client, no PostHog), so
 * `pnpm test:unit` covers it. Compares the purchase row before the write with
 * the state the write kept, so a repeated webhook or a sync after the webhook
 * finds nothing new and sends nothing.
 */

export type PurchaseState = {
  status: BillingPurchaseStatus;
  expiresAt: Date | null;
  /** Inside a free trial (see purchaseInTrial). */
  inTrial: boolean;
};

/** What the purchase status alone cannot say. */
export type SubscriptionChangeHint = {
  /** Apple: renewal switched off (DID_CHANGE_RENEWAL_STATUS / AUTO_RENEW_DISABLED). */
  renewalTurnedOff?: boolean;
  /** Stripe: the subscription ended (`canceled`), which our status also calls `cancelled`. */
  ended?: boolean;
  /** Refund, revocation, voided purchase. */
  revoked?: boolean;
};

export type SubscriptionChange =
  | { event: "subscription_cancelled"; inTrial: boolean }
  | { event: "subscription_expired"; wasTrial: boolean; revoked: boolean }
  | { event: "subscription_converted" }
  | { event: "subscription_renewed" };

const ENTITLED: ReadonlySet<BillingPurchaseStatus> = new Set([
  "active",
  "trialing",
  "past_due",
]);
const LOST: ReadonlySet<BillingPurchaseStatus> = new Set(["expired", "revoked"]);

/** A renewal moves the end of the period by at least this much (a month is ~28 days). */
const RENEWAL_MIN_MS = 24 * 60 * 60 * 1000;

/**
 * In a free trial: `trialing` (App Store, Stripe); a Stripe subscription whose raw
 * status is still `trialing` after renewal was switched off (our status: `cancelled`);
 * a Google Play line item in its free-trial offer phase (Google keeps the state
 * ACTIVE during a trial).
 */
export function purchaseInTrial(input: {
  providerId: string;
  status: BillingPurchaseStatus;
  payload: unknown;
}): boolean {
  if (input.status === "trialing") return true;
  const raw = input.payload as { status?: unknown; lineItems?: unknown } | null;
  if (input.providerId === "stripe") return raw?.status === "trialing";
  if (input.providerId !== "google") return false;
  const lineItems = raw?.lineItems;
  if (!Array.isArray(lineItems)) return false;
  const phase = (lineItems[0] as { offerPhase?: unknown } | undefined)?.offerPhase;
  return Boolean(
    phase &&
      typeof phase === "object" &&
      (phase as { freeTrial?: unknown }).freeTrial != null,
  );
}

export function subscriptionChanges(
  previous: PurchaseState | null,
  next: PurchaseState,
  hint: SubscriptionChangeHint = {},
): SubscriptionChange[] {
  // A new purchase is `subscription_activated` (verifyAndApplyPurchase), not a change.
  if (!previous) return [];

  const nextStatus: BillingPurchaseStatus =
    hint.ended || hint.revoked ? "expired" : next.status;
  const wasEntitled = ENTITLED.has(previous.status);

  if (LOST.has(nextStatus)) {
    // From a live or a cancelled (still running) subscription only: not from a
    // superseded row, a payment that never went through, or one already over.
    if (wasEntitled || previous.status === "cancelled") {
      return [
        {
          event: "subscription_expired",
          wasTrial: previous.inTrial,
          revoked: Boolean(hint.revoked) || nextStatus === "revoked",
        },
      ];
    }
    return [];
  }

  if (wasEntitled && nextStatus === "cancelled") {
    return [{ event: "subscription_cancelled", inTrial: previous.inTrial }];
  }
  if (wasEntitled && hint.renewalTurnedOff && ENTITLED.has(nextStatus)) {
    return [{ event: "subscription_cancelled", inTrial: next.inTrial }];
  }

  if (nextStatus !== "active" || next.inTrial) return [];

  if (previous.inTrial && (wasEntitled || previous.status === "cancelled")) {
    return [{ event: "subscription_converted" }];
  }

  if (
    (previous.status === "active" || previous.status === "past_due") &&
    previous.expiresAt &&
    next.expiresAt &&
    next.expiresAt.getTime() - previous.expiresAt.getTime() >= RENEWAL_MIN_MS
  ) {
    return [{ event: "subscription_renewed" }];
  }
  return [];
}
