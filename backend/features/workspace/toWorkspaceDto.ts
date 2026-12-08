import type { Prisma, WorkspaceMember, WorkspaceRole } from "@prisma/client";

import { grantInForce, premiumSource } from "@/lib/billing/manualPremium";
import { entitlementFromSubscription } from "@/lib/premium";

import type { WorkspaceDTO } from "./schemas";

export const workspaceSubscriptionSelect = {
  status: true,
  currentPeriodEnd: true,
  productId: true,
  billingOwnerUserId: true,
  activePurchaseId: true,
} as const;

/**
 * What toWorkspaceDto reads besides the workspace: the subscription, the member count and
 * the grants of Premium given by hand that were not taken back (for premiumSource).
 */
export const workspaceDtoInclude = {
  subscription: { select: workspaceSubscriptionSelect },
  _count: { select: { members: true } },
  premiumGrants: {
    where: { revokedAt: null },
    select: { endsAt: true, revokedAt: true },
  },
} as const satisfies Prisma.WorkspaceInclude;

type WorkspaceWithRelations = Prisma.WorkspaceGetPayload<{
  include: typeof workspaceDtoInclude;
}>;

export function toWorkspaceDto(
  workspace: WorkspaceWithRelations,
  role: WorkspaceRole,
  now = new Date(),
): WorkspaceDTO {
  const entitlement = entitlementFromSubscription(workspace.subscription, now);
  return {
    id: workspace.id,
    name: workspace.name,
    icon: workspace.icon,
    role,
    isOwner: role === "owner",
    memberCount: workspace._count.members,
    plan: entitlement.plan,
    billingStatus: entitlement.status,
    currentPeriodEnd: entitlement.currentPeriodEnd
      ? entitlement.currentPeriodEnd.toISOString()
      : null,
    premiumSource: premiumSource({
      isPremium: entitlement.isPremium,
      activePurchaseId: workspace.subscription?.activePurchaseId ?? null,
      grantInForce: workspace.premiumGrants.some((grant) => grantInForce(grant, now)),
    }),
    createdAt: workspace.createdAt.toISOString(),
    updatedAt: workspace.updatedAt.toISOString(),
  };
}

export type MembershipWithWorkspace = WorkspaceMember & {
  workspace: WorkspaceWithRelations;
};
