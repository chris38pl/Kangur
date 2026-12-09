import type { HouseholdFacts, HouseholdMemberFacts } from "@/lib/admin/cardRules";
import { isTestPurchasePayload, planEnd, planKind } from "@/lib/admin/planRules";
import type { GrantRecord, PersonRef, PurchaseRecord } from "@/lib/admin/premiumRules";
import { prisma } from "@/lib/prisma";

import { platformHintSql } from "./phone";
import { planFactsFromJson, planFactsJsonSql } from "./plan";

type RawHousehold = {
  id: string;
  name: string;
  createdAt: Date;
  automatic: boolean;
  creatorId: string | null;
  creatorEmail: string | null;
  creatorDisplayName: string | null;
  creatorLastNameInitial: string | null;
  lists: number;
  items: number;
  finishedShopping: number;
  ai: number;
  lastActiveAt: Date | null;
  invitesSent: number;
  invitesAccepted: number;
  invitesWaiting: number;
  plan: unknown;
};

type RawMember = {
  id: string;
  email: string;
  displayName: string | null;
  lastNameInitial: string | null;
  accountTag: string;
  role: string;
  joinedAt: Date;
  lastActiveAt: Date | null;
  platform: string | null;
  version: string | null;
};

const PERSON_SELECT = { id: true, email: true, displayName: true, lastNameInitial: true } as const;

export type HouseholdCard = {
  home: HouseholdFacts;
  grants: GrantRecord[];
  purchases: PurchaseRecord[];
};

/**
 * One household for the card: people, counts, invitations, plan, manual Premium grants
 * and store purchases. Null when there is no such household. Counts only: no list or
 * product names.
 */
export async function loadHousehold(id: string, now: Date): Promise<HouseholdCard | null> {
  const rows = await prisma.$queryRaw<RawHousehold[]>`
    SELECT
      w."id",
      w."name",
      w."createdAt",
      NOT EXISTS (
        SELECT 1 FROM "Workspace" w0
        WHERE w0."createdByUserId" = w."createdByUserId"
          AND (w0."createdAt", w0."id") < (w."createdAt", w."id")
      ) AS "automatic",
      c."id" AS "creatorId",
      c."email" AS "creatorEmail",
      c."displayName" AS "creatorDisplayName",
      c."lastNameInitial" AS "creatorLastNameInitial",
      (SELECT count(*)::int FROM "ShoppingList" l WHERE l."workspaceId" = w."id") AS "lists",
      (SELECT count(*)::int FROM "ShoppingItem" i JOIN "ShoppingList" l ON l."id" = i."listId"
        WHERE l."workspaceId" = w."id") AS "items",
      (SELECT count("finishedAt")::int FROM "ShoppingSession" s
        WHERE s."workspaceId" = w."id") AS "finishedShopping",
      (SELECT count(*)::int FROM "AiProposalRun" r WHERE r."workspaceId" = w."id") AS "ai",
      greatest(
        (SELECT max(l."createdAt") FROM "ShoppingList" l WHERE l."workspaceId" = w."id"),
        (SELECT max(i."createdAt") FROM "ShoppingItem" i JOIN "ShoppingList" l ON l."id" = i."listId"
          WHERE l."workspaceId" = w."id"),
        (SELECT max(e."createdAt") FROM "ShoppingEvent" e JOIN "ShoppingList" l ON l."id" = e."listId"
          WHERE l."workspaceId" = w."id"),
        (SELECT max(coalesce(s."finishedAt", s."startedAt")) FROM "ShoppingSession" s
          WHERE s."workspaceId" = w."id"),
        (SELECT max(r."createdAt") FROM "AiProposalRun" r WHERE r."workspaceId" = w."id")
      ) AS "lastActiveAt",
      (SELECT count(*)::int FROM "Invitation" i WHERE i."workspaceId" = w."id") AS "invitesSent",
      (SELECT count(*)::int FROM "Invitation" i
        WHERE i."workspaceId" = w."id" AND i."status" = 'accepted') AS "invitesAccepted",
      (SELECT count(*)::int FROM "Invitation" i
        WHERE i."workspaceId" = w."id" AND i."status" = 'pending'
          AND i."expiresAt" > ${now}) AS "invitesWaiting",
      ${planFactsJsonSql("s", "bp")} AS "plan"
    FROM "Workspace" w
    LEFT JOIN "User" c ON c."id" = w."createdByUserId"
    LEFT JOIN "Subscription" s ON s."workspaceId" = w."id"
    LEFT JOIN "BillingPurchase" bp ON bp."id" = s."activePurchaseId"
    WHERE w."id" = ${id}`;

  const row = rows[0];
  if (!row) return null;

  const [members, grants, purchases] = await Promise.all([
    prisma.$queryRaw<RawMember[]>`
      SELECT
        u."id",
        u."email",
        u."displayName",
        u."lastNameInitial",
        u."accountTag"::text AS "accountTag",
        m."role"::text AS "role",
        m."joinedAt",
        greatest(
          u."lastSeenAt",
          u."createdAt",
          (SELECT max("createdAt") FROM "ShoppingEvent" WHERE "actorUserId" = u."id"),
          (SELECT max("createdAt") FROM "ShoppingList" WHERE "createdByUserId" = u."id"),
          (SELECT max("createdAt") FROM "ShoppingItem" WHERE "addedByUserId" = u."id"),
          (SELECT max("createdAt") FROM "AiProposalRun" WHERE "userId" = u."id"),
          (SELECT max(coalesce("finishedAt", "startedAt")) FROM "ShoppingSession"
            WHERE "actorUserId" = u."id")
        ) AS "lastActiveAt",
        coalesce(u."lastSeenPlatform", d."platform", ${platformHintSql("u")}) AS "platform",
        coalesce(
          u."lastSeenAppVersion",
          d."appVersion",
          CASE WHEN u."lastSeenPlatform" IN ('ios', 'android') THEN '1.0.8' END
        ) AS "version"
      FROM "WorkspaceMember" m
      JOIN "User" u ON u."id" = m."userId"
      LEFT JOIN LATERAL (
        SELECT pd."platform", pd."appVersion" FROM "PushDevice" pd
        WHERE pd."userId" = u."id" ORDER BY pd."lastSeenAt" DESC LIMIT 1
      ) d ON TRUE
      WHERE m."workspaceId" = ${id}
      ORDER BY m."joinedAt", u."id"`,
    prisma.premiumGrant.findMany({
      where: { workspaceId: id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        endsAt: true,
        note: true,
        revokedAt: true,
        grantedBy: { select: PERSON_SELECT },
        grantedByName: true,
        revokedBy: { select: PERSON_SELECT },
      },
    }),
    prisma.billingPurchase.findMany({
      where: { workspaceId: id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        createdAt: true,
        providerId: true,
        productId: true,
        status: true,
        expiresAt: true,
        payload: true,
        user: { select: PERSON_SELECT },
      },
    }),
  ]);

  const facts = planFactsFromJson(row.plan);
  const plan = planKind(facts, now);
  const creator: PersonRef | null =
    row.creatorId && row.creatorEmail
      ? {
          id: row.creatorId,
          email: row.creatorEmail,
          displayName: row.creatorDisplayName,
          lastNameInitial: row.creatorLastNameInitial,
        }
      : null;

  const home: HouseholdFacts = {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt,
    automatic: row.automatic,
    creator,
    members: members.map(
      (member): HouseholdMemberFacts => ({
        ...member,
        platform: member.platform?.toLowerCase() ?? null,
      }),
    ),
    lists: row.lists,
    items: row.items,
    finishedShopping: row.finishedShopping,
    ai: row.ai,
    lastActiveAt: row.lastActiveAt,
    invitations: {
      sent: row.invitesSent,
      accepted: row.invitesAccepted,
      waiting: row.invitesWaiting,
    },
    plan,
    planEnds: planEnd(plan, facts),
  };

  return {
    home,
    grants,
    purchases: purchases.map((purchase) => ({
      id: purchase.id,
      createdAt: purchase.createdAt,
      provider: purchase.providerId,
      productId: purchase.productId,
      status: purchase.status,
      expiresAt: purchase.expiresAt,
      test: isTestPurchasePayload(purchase.payload),
      buyer: purchase.user,
    })),
  };
}
