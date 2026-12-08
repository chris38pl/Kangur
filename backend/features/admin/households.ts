import type { HouseholdMember, HouseholdRow } from "@/lib/admin/householdRules";
import { planKind } from "@/lib/admin/planRules";
import { prisma } from "@/lib/prisma";

import { planFactsFromJson, planFactsJsonSql } from "./plan";

type RawHousehold = {
  id: string;
  name: string;
  createdAt: Date;
  automatic: boolean;
  members: unknown[] | null;
  lists: number;
  finishedShopping: number;
  ai: number;
  lastActiveAt: Date | null;
  plan: unknown;
  grantEnds: Date | null;
};

function member(value: unknown): HouseholdMember | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || typeof record.email !== "string") return null;
  return {
    id: record.id,
    email: record.email,
    displayName: typeof record.displayName === "string" ? record.displayName : null,
    lastNameInitial: typeof record.lastNameInitial === "string" ? record.lastNameInitial : null,
    accountTag: typeof record.accountTag === "string" ? record.accountTag : "regular",
  };
}

/**
 * Every household with its people, counts, last action and plan, in one query. Filters,
 * search and order run in lib/admin/householdRules.ts.
 */
export async function loadHouseholds(now: Date): Promise<HouseholdRow[]> {
  const rows = await prisma.$queryRaw<RawHousehold[]>`
    WITH firsts AS (
      SELECT DISTINCT ON ("createdByUserId") "id" FROM "Workspace"
      ORDER BY "createdByUserId", "createdAt", "id"
    ),
    lists AS (
      SELECT "workspaceId" AS wid, count(*)::int AS n, max("createdAt") AS at
      FROM "ShoppingList" GROUP BY 1
    ),
    items AS (
      SELECT l."workspaceId" AS wid, max(i."createdAt") AS at
      FROM "ShoppingItem" i JOIN "ShoppingList" l ON l."id" = i."listId" GROUP BY 1
    ),
    events AS (
      SELECT l."workspaceId" AS wid, max(e."createdAt") AS at
      FROM "ShoppingEvent" e JOIN "ShoppingList" l ON l."id" = e."listId" GROUP BY 1
    ),
    shopping AS (
      SELECT "workspaceId" AS wid, count("finishedAt")::int AS finished,
        max(coalesce("finishedAt", "startedAt")) AS at
      FROM "ShoppingSession" GROUP BY 1
    ),
    ai AS (
      SELECT "workspaceId" AS wid, count(*)::int AS n, max("createdAt") AS at
      FROM "AiProposalRun" GROUP BY 1
    ),
    members AS (
      SELECT m."workspaceId" AS wid,
        jsonb_agg(jsonb_build_object(
          'id', u."id",
          'email', u."email",
          'displayName', u."displayName",
          'lastNameInitial', u."lastNameInitial",
          'accountTag', u."accountTag"::text
        ) ORDER BY m."joinedAt", u."id") AS list
      FROM "WorkspaceMember" m JOIN "User" u ON u."id" = m."userId" GROUP BY 1
    ),
    grants AS (
      SELECT DISTINCT ON ("workspaceId") "workspaceId" AS wid, "endsAt"
      FROM "PremiumGrant" WHERE "revokedAt" IS NULL
      ORDER BY "workspaceId", "createdAt" DESC
    )
    SELECT
      w."id",
      w."name",
      w."createdAt",
      (f."id" IS NOT NULL) AS automatic,
      mb.list AS members,
      coalesce(l.n, 0) AS lists,
      coalesce(sh.finished, 0) AS "finishedShopping",
      coalesce(a.n, 0) AS ai,
      greatest(l.at, it.at, ev.at, sh.at, a.at) AS "lastActiveAt",
      ${planFactsJsonSql("s", "bp")} AS plan,
      g."endsAt" AS "grantEnds"
    FROM "Workspace" w
    LEFT JOIN firsts f ON f."id" = w."id"
    LEFT JOIN members mb ON mb.wid = w."id"
    LEFT JOIN lists l ON l.wid = w."id"
    LEFT JOIN items it ON it.wid = w."id"
    LEFT JOIN events ev ON ev.wid = w."id"
    LEFT JOIN shopping sh ON sh.wid = w."id"
    LEFT JOIN ai a ON a.wid = w."id"
    LEFT JOIN grants g ON g.wid = w."id"
    LEFT JOIN "Subscription" s ON s."workspaceId" = w."id"
    LEFT JOIN "BillingPurchase" bp ON bp."id" = s."activePurchaseId"`;

  return rows.map((row) => {
    const facts = planFactsFromJson(row.plan);
    const plan = planKind(facts, now);
    return {
      id: row.id,
      name: row.name,
      createdAt: row.createdAt,
      automatic: row.automatic,
      members: (row.members ?? [])
        .map(member)
        .filter((value): value is HouseholdMember => value !== null),
      lists: row.lists,
      finishedShopping: row.finishedShopping,
      ai: row.ai,
      lastActiveAt: row.lastActiveAt,
      plan,
      planEnds: plan === "manual" ? row.grantEnds : (facts?.currentPeriodEnd ?? null),
    };
  });
}
