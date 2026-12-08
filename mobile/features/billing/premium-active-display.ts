/**
 * What the Premium screen shows for a household that has Premium: the box with the days
 * left and the store actions. Pure so it can be tested with node --test.
 */
export type PremiumEndBox = "trial" | "renewal" | "cancelled" | "manual";

export type PremiumActiveDisplay = {
  /** The box with the days left until periodEnd; null: no box. */
  box: PremiumEndBox | null;
  periodEnd: string | null;
  /** "Anuluj w dowolnym momencie": a store plan that still renews. */
  cancelAnytime: boolean;
  /** "Zarządzaj subskrypcją", for owners and admins: any store plan. */
  manage: boolean;
};

export function premiumActiveDisplay(workspace: {
  billingStatus: string;
  currentPeriodEnd: string | null;
  premiumSource: "store" | "manual" | null;
}): PremiumActiveDisplay {
  if (workspace.premiumSource === "manual") {
    // Given by hand: no store plan to manage or cancel. It ends only when it was given with
    // an end (billingStatus "cancelled" until then); without one it has no end, whatever an
    // old store row left in currentPeriodEnd.
    const periodEnd =
      workspace.billingStatus === "cancelled" ? workspace.currentPeriodEnd : null;
    return {
      box: periodEnd ? "manual" : null,
      periodEnd,
      cancelAnytime: false,
      manage: false,
    };
  }

  const periodEnd = workspace.currentPeriodEnd;
  const cancelled = workspace.billingStatus === "cancelled";
  let box: PremiumEndBox | null = null;
  if (periodEnd) {
    box = cancelled
      ? "cancelled"
      : workspace.billingStatus === "trialing"
        ? "trial"
        : "renewal";
  }
  return { box, periodEnd, cancelAnytime: !cancelled, manage: true };
}
