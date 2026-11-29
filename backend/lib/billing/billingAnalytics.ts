import { Analytics } from "@/lib/analytics";

import type { ApplyPurchaseResult } from "./applyPurchase";
import {
  subscriptionChanges,
  type SubscriptionChangeHint,
} from "./subscriptionChange";

/**
 * Analytics after one committed ApplyPurchase: `billing_apply_completed` as
 * before (distinct id = workspace), then each subscription change it made
 * (cancelled, expired, converted, renewed) with the buyer as distinct id, so it
 * joins the same person's app funnel like `subscription_activated`.
 */
export function trackBillingApply(input: {
  provider: "google" | "apple" | "stripe";
  workspaceId: string;
  /** The billing owner who bought it. */
  userId: string;
  result: Pick<ApplyPurchaseResult, "productId" | "status" | "previous" | "next">;
  hint?: SubscriptionChangeHint;
}): void {
  const base = {
    workspace_id: input.workspaceId,
    provider: input.provider,
    product_id: input.result.productId,
    status: input.result.status,
  };
  Analytics.track("billing_apply_completed", base, input.workspaceId);

  const changes = subscriptionChanges(
    input.result.previous,
    input.result.next,
    input.hint,
  );
  for (const change of changes) {
    switch (change.event) {
      case "subscription_cancelled":
        Analytics.track(
          "subscription_cancelled",
          { ...base, in_trial: change.inTrial },
          input.userId,
        );
        break;
      case "subscription_expired":
        Analytics.track(
          "subscription_expired",
          { ...base, was_trial: change.wasTrial, revoked: change.revoked },
          input.userId,
        );
        break;
      case "subscription_converted":
        Analytics.track("subscription_converted", base, input.userId);
        break;
      case "subscription_renewed":
        Analytics.track("subscription_renewed", base, input.userId);
        break;
    }
  }
}
