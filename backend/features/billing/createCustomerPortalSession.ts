import type Stripe from "stripe";

import { Analytics } from "@/lib/analytics";
import { authorize, requireRole } from "@/lib/authorize";
import { validationError } from "@/lib/auth/errors";
import { getStripeCustomerIdForWorkspace } from "@/lib/billing";
import { getBillingReturnUrlBase, getStripe } from "@/lib/stripe";

function billingReturnUrl(workspaceId: string): string {
  const base = getBillingReturnUrlBase();
  const params = new URLSearchParams({ workspaceId });
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}${params.toString()}`;
}

type PortalSessions = Pick<Stripe["billingPortal"]["sessions"], "create">;

/**
 * Stripe's customer portal for this workspace's subscription. `portal` is for
 * tests; the app always uses Stripe. `billing_portal_opened` after Stripe gives
 * the address: an early sign of a cancellation.
 */
export async function createCustomerPortalSession(
  input: {
    workspaceId: string;
    userId: string;
  },
  portal?: PortalSessions,
): Promise<{ url: string }> {
  const { membership } = await authorize(input.workspaceId, input.userId);
  requireRole(
    membership,
    ["owner", "admin"],
    "Only owners and admins can manage billing.",
  );

  const customerId = await getStripeCustomerIdForWorkspace(input.workspaceId);
  if (!customerId) {
    throw validationError("No Stripe customer for this workspace yet.");
  }

  const sessions = portal ?? getStripe().billingPortal.sessions;
  const session = await sessions.create({
    customer: customerId,
    return_url: billingReturnUrl(input.workspaceId),
  });

  Analytics.track(
    "billing_portal_opened",
    { workspace_id: input.workspaceId, provider: "stripe" },
    input.userId,
  );

  return { url: session.url };
}
