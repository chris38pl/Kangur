import type { SubscriptionStatus } from "@prisma/client";

/*
 * Premium given by hand (PremiumGrant). Subscription still decides Premium for the app
 * (lib/premium.ts); a manual one has no activePurchaseId. Pure: tests in
 * manualPremium.test.ts.
 */

/** The product and feature set the SQL grants before the admin panel used. */
export const MANUAL_PRODUCT_ID = "PREMIUM_MONTHLY";
export const MANUAL_FEATURE_SET = "PREMIUM_V1";

export type GrantTerms = { endsAt: Date | null; revokedAt: Date | null };

/** Not taken back and not past its end. */
export function grantInForce(grant: GrantTerms, now: Date): boolean {
  if (grant.revokedAt !== null) return false;
  return grant.endsAt === null || grant.endsAt.getTime() > now.getTime();
}

export type ManualSubscriptionFields = {
  status: SubscriptionStatus;
  productId: string;
  featureSetAtPurchase: string;
  billingOwnerUserId: null;
  activePurchaseId: null;
  currentPeriodEnd: Date | null;
};

/**
 * The Subscription row for Premium given by hand. Without an end it is active. With an end
 * it is cancelled with that period end: lib/premium.ts gives Premium until then, so it
 * ends by itself, with no job. No billing owner: a store webhook would otherwise credit a
 * later purchase to the admin.
 */
export function manualSubscriptionFields(endsAt: Date | null): ManualSubscriptionFields {
  return {
    status: endsAt ? "cancelled" : "active",
    productId: MANUAL_PRODUCT_ID,
    featureSetAtPurchase: MANUAL_FEATURE_SET,
    billingOwnerUserId: null,
    activePurchaseId: null,
    currentPeriodEnd: endsAt,
  };
}

/**
 * Where a household's Premium comes from, for the app (WorkspaceDTO.premiumSource): store
 * (a purchase in App Store, Google Play or Stripe) or manual (given by hand). Null on Free.
 */
export type PremiumSource = "store" | "manual";

/**
 * Manual only with no purchase on the subscription and a grant in force. A row without a
 * purchase is not enough: a Stripe customer shell and a purchase deleted later also have
 * none. A purchase that gives Premium always wins, as in storeUpdateKeepsManual.
 */
export function premiumSource(facts: {
  isPremium: boolean;
  activePurchaseId: string | null;
  grantInForce: boolean;
}): PremiumSource | null {
  if (!facts.isPremium) return null;
  return facts.activePurchaseId === null && facts.grantInForce ? "manual" : "store";
}

/**
 * Whether a store update leaves Premium given by hand in place. A purchase that gives
 * Premium always wins. One that does not (expired, refunded, in billing retry) must not end
 * a grant that is still in force: the app's silent restore on the Premium screen refreshes
 * old purchases too.
 */
export function storeUpdateKeepsManual(storeGivesPremium: boolean, manualInForce: boolean): boolean {
  return !storeGivesPremium && manualInForce;
}
