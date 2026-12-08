import type { Prisma } from "@prisma/client";

import { planKind, type PlanKind } from "@/lib/admin/planRules";
import {
  canRevoke,
  grantEndsAt,
  grantRefusal,
  PREMIUM_MESSAGE,
  TAG_MESSAGE,
  type AccountTagValue,
  type ActionState,
  type GrantTerm,
} from "@/lib/admin/premiumRules";
import { manualSubscriptionFields } from "@/lib/billing/manualPremium";
import { prisma } from "@/lib/prisma";

import type { AdminUser } from "./auth";
import { planFactsFromJson, planFactsJsonSql } from "./plan";

/**
 * Locks the household row, so two grants or a grant and a revoke never run at once, and
 * reads its plan as the app sees it. Null when there is no such household.
 */
async function lockHousehold(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  now: Date,
): Promise<{ plan: PlanKind; liveGrantIds: string[] } | null> {
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Workspace" WHERE "id" = ${workspaceId} FOR UPDATE`;
  if (locked.length === 0) return null;

  const rows = await tx.$queryRaw<{ plan: unknown }[]>`
    SELECT ${planFactsJsonSql("s", "bp")} AS "plan"
    FROM "Subscription" s
    LEFT JOIN "BillingPurchase" bp ON bp."id" = s."activePurchaseId"
    WHERE s."workspaceId" = ${workspaceId}`;
  const live = await tx.premiumGrant.findMany({
    where: { workspaceId, revokedAt: null, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
    select: { id: true },
  });
  return {
    plan: planKind(planFactsFromJson(rows[0]?.plan ?? null), now),
    liveGrantIds: live.map((grant) => grant.id),
  };
}

/**
 * "Przyznaj Premium": a PremiumGrant with who and why, and the household's subscription
 * written the manual way (lib/billing/manualPremium.ts). Refused while a grant is in force
 * or a store purchase gives Premium.
 */
export async function grantManualPremium(
  admin: AdminUser,
  workspaceId: string,
  term: GrantTerm,
  note: string | null,
  now: Date,
): Promise<ActionState> {
  return prisma.$transaction(async (tx) => {
    const household = await lockHousehold(tx, workspaceId, now);
    if (!household) return { status: "error", message: PREMIUM_MESSAGE.missing };
    const refusal = grantRefusal(household.plan, household.liveGrantIds.length > 0);
    if (refusal) return { status: "error", message: PREMIUM_MESSAGE[refusal] };

    // A grant the app no longer sees (grantRefusal) ends here, so one grant stays in force.
    if (household.liveGrantIds.length > 0) {
      await tx.premiumGrant.updateMany({
        where: { id: { in: household.liveGrantIds } },
        data: { revokedAt: now, revokedByUserId: admin.id },
      });
    }
    const endsAt = grantEndsAt(term, now);
    await tx.premiumGrant.create({
      data: { workspaceId, grantedByUserId: admin.id, note, endsAt, createdAt: now },
    });
    const manual = manualSubscriptionFields(endsAt);
    await tx.subscription.upsert({
      where: { workspaceId },
      create: { workspaceId, ...manual },
      update: manual,
    });
    return { status: "ok", message: PREMIUM_MESSAGE.granted };
  });
}

/**
 * "Odbierz Premium": marks the grants in force as revoked. A manual subscription goes, so
 * the household is on Free again; a store purchase that gives Premium stays as it is.
 */
export async function revokeManualPremium(
  admin: AdminUser,
  workspaceId: string,
  now: Date,
): Promise<ActionState> {
  return prisma.$transaction(async (tx) => {
    const household = await lockHousehold(tx, workspaceId, now);
    if (!household) return { status: "error", message: PREMIUM_MESSAGE.missing };
    if (!canRevoke(household.plan, household.liveGrantIds.length > 0)) {
      return { status: "error", message: PREMIUM_MESSAGE.nothingToRevoke };
    }

    if (household.liveGrantIds.length > 0) {
      await tx.premiumGrant.updateMany({
        where: { id: { in: household.liveGrantIds } },
        data: { revokedAt: now, revokedByUserId: admin.id },
      });
    }
    if (household.plan === "manual") {
      await tx.subscription.delete({ where: { workspaceId } });
      return { status: "ok", message: PREMIUM_MESSAGE.revoked };
    }
    const storePremium = household.plan !== "free";
    return {
      status: "ok",
      message: storePremium ? PREMIUM_MESSAGE.revokedStore : PREMIUM_MESSAGE.revoked,
    };
  });
}

/**
 * The account tag, with when and who. Plain SQL, so User.updatedAt (sent to the app in /me)
 * stays as it is: a tag set in the panel is not a change the person made.
 */
export async function setAccountTag(
  admin: AdminUser,
  userId: string,
  tag: AccountTagValue,
  now: Date,
): Promise<ActionState> {
  const rows = await prisma.$queryRaw<{ accountTag: string }[]>`
    SELECT "accountTag"::text AS "accountTag" FROM "User" WHERE "id" = ${userId}`;
  const current = rows[0];
  if (!current) return { status: "error", message: TAG_MESSAGE.missing };
  if (current.accountTag === tag) return { status: "ok", message: TAG_MESSAGE.saved };

  await prisma.$executeRaw`
    UPDATE "User"
    SET "accountTag" = ${tag}::"AccountTag",
        "accountTagSetAt" = ${now},
        "accountTagSetByUserId" = ${admin.id}
    WHERE "id" = ${userId}`;
  return { status: "ok", message: TAG_MESSAGE.saved };
}
