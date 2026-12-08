import { ACTIVE_DAYS_WINDOW, type PersonFacts, type PersonHome } from "@/lib/admin/cardRules";
import { addDays, warsawDay } from "@/lib/admin/overviewRules";
import { planEnd, planKind } from "@/lib/admin/planRules";
import { prisma } from "@/lib/prisma";

import { platformHintSql } from "./phone";
import { planFactsFromJson, planFactsJsonSql } from "./plan";

type RawPerson = {
  id: string;
  email: string;
  displayName: string | null;
  lastNameInitial: string | null;
  accountTag: string;
  accountTagSetAt: Date | null;
  setById: string | null;
  setByEmail: string | null;
  setByDisplayName: string | null;
  setByLastNameInitial: string | null;
  platformRole: string;
  locale: string | null;
  createdAt: Date;
  lastActiveAt: Date | null;
  platform: string | null;
  version: string | null;
  firstPlatform: string | null;
  lists: number;
  items: number;
  ai: number;
  finishedShopping: number;
  invitesSent: number;
  activeDays: number;
  activityDataSince: string | null;
  firstListAt: Date | null;
  firstListItems: number | null;
  firstAiAt: Date | null;
  firstAiSource: string | null;
  firstAiItems: number | null;
  firstAiStatus: string | null;
  firstShoppingAt: Date | null;
  firstShoppingBought: number | null;
  firstShoppingTotal: number | null;
};

type RawHome = {
  id: string;
  name: string;
  role: string;
  joinedAt: Date;
  createdAt: Date;
  members: number;
  lists: number;
  plan: unknown;
};

/**
 * One person for the card: who, last use, counts, the first list, AI and shopping, days
 * of use, and their households with plans. Null when there is no such account. Counts
 * only: no list or product names.
 */
export async function loadPerson(
  id: string,
  now: Date,
): Promise<{ person: PersonFacts; homes: PersonHome[] } | null> {
  const since = addDays(warsawDay(now), -(ACTIVE_DAYS_WINDOW - 1));
  const rows = await prisma.$queryRaw<RawPerson[]>`
    SELECT
      u."id",
      u."email",
      u."displayName",
      u."lastNameInitial",
      u."accountTag"::text AS "accountTag",
      u."accountTagSetAt",
      sb."id" AS "setById",
      sb."email" AS "setByEmail",
      sb."displayName" AS "setByDisplayName",
      sb."lastNameInitial" AS "setByLastNameInitial",
      u."platformRole"::text AS "platformRole",
      u."locale",
      u."createdAt",
      greatest(
        u."lastSeenAt",
        u."createdAt",
        (SELECT max("createdAt") FROM "ShoppingEvent" WHERE "actorUserId" = u."id"),
        (SELECT max("createdAt") FROM "ShoppingList" WHERE "createdByUserId" = u."id"),
        (SELECT max("createdAt") FROM "ShoppingItem" WHERE "addedByUserId" = u."id"),
        (SELECT max("createdAt") FROM "AiProposalRun" WHERE "userId" = u."id"),
        (SELECT max(coalesce("finishedAt", "startedAt")) FROM "ShoppingSession" WHERE "actorUserId" = u."id")
      ) AS "lastActiveAt",
      coalesce(u."lastSeenPlatform", last_device."platform", ${platformHintSql("u")}) AS "platform",
      coalesce(
        u."lastSeenAppVersion",
        last_device."appVersion",
        CASE WHEN u."lastSeenPlatform" IN ('ios', 'android') THEN '1.0.8' END
      ) AS "version",
      coalesce(first_device."platform", u."lastSeenPlatform", ${platformHintSql("u")}) AS "firstPlatform",
      (SELECT count(*)::int FROM "ShoppingList" WHERE "createdByUserId" = u."id") AS "lists",
      (SELECT count(*)::int FROM "ShoppingItem" WHERE "addedByUserId" = u."id") AS "items",
      (SELECT count(*)::int FROM "AiProposalRun" WHERE "userId" = u."id") AS "ai",
      (SELECT count(*)::int FROM "ShoppingSession"
        WHERE "actorUserId" = u."id" AND "finishedAt" IS NOT NULL) AS "finishedShopping",
      (SELECT count(*)::int FROM "Invitation" WHERE "invitedByUserId" = u."id") AS "invitesSent",
      (SELECT count(*)::int FROM "UserActivityDay"
        WHERE "userId" = u."id" AND "day" >= ${since}::date) AS "activeDays",
      (SELECT to_char(min("day"), 'YYYY-MM-DD') FROM "UserActivityDay") AS "activityDataSince",
      fl."createdAt" AS "firstListAt",
      fl.items AS "firstListItems",
      fa."createdAt" AS "firstAiAt",
      fa.source AS "firstAiSource",
      fa.items AS "firstAiItems",
      fa.status AS "firstAiStatus",
      fs."finishedAt" AS "firstShoppingAt",
      fs.bought AS "firstShoppingBought",
      fs.total AS "firstShoppingTotal"
    FROM "User" u
    LEFT JOIN "User" sb ON sb."id" = u."accountTagSetByUserId"
    LEFT JOIN LATERAL (
      SELECT pd."platform", pd."appVersion" FROM "PushDevice" pd
      WHERE pd."userId" = u."id" ORDER BY pd."lastSeenAt" DESC LIMIT 1
    ) last_device ON TRUE
    LEFT JOIN LATERAL (
      SELECT pd."platform" FROM "PushDevice" pd
      WHERE pd."userId" = u."id" ORDER BY pd."createdAt" LIMIT 1
    ) first_device ON TRUE
    LEFT JOIN LATERAL (
      SELECT l."createdAt",
        (SELECT count(*)::int FROM "ShoppingItem" it
          WHERE it."listId" = l."id" AND it."status" <> 'removed') AS items
      FROM "ShoppingList" l WHERE l."createdByUserId" = u."id"
      ORDER BY l."createdAt", l."id" LIMIT 1
    ) fl ON TRUE
    LEFT JOIN LATERAL (
      SELECT r."createdAt", r."source"::text AS source, r."status"::text AS status,
        CASE
          WHEN jsonb_typeof(r."proposal"->'operations') = 'array'
            THEN jsonb_array_length(r."proposal"->'operations')
          WHEN jsonb_typeof(r."proposal"->'items') = 'array'
            THEN jsonb_array_length(r."proposal"->'items')
        END AS items
      FROM "AiProposalRun" r WHERE r."userId" = u."id"
      ORDER BY r."createdAt", r."id" LIMIT 1
    ) fa ON TRUE
    LEFT JOIN LATERAL (
      SELECT s."finishedAt",
        (SELECT count(*)::int FROM "ShoppingItem" it
          WHERE it."listId" = s."listId" AND it."status" = 'bought') AS bought,
        (SELECT count(*)::int FROM "ShoppingItem" it
          WHERE it."listId" = s."listId" AND it."status" <> 'removed') AS total
      FROM "ShoppingSession" s WHERE s."actorUserId" = u."id" AND s."finishedAt" IS NOT NULL
      ORDER BY s."finishedAt", s."id" LIMIT 1
    ) fs ON TRUE
    WHERE u."id" = ${id}`;

  const row = rows[0];
  if (!row) return null;

  const homeRows = await prisma.$queryRaw<RawHome[]>`
    SELECT
      w."id",
      w."name",
      m."role"::text AS "role",
      m."joinedAt",
      w."createdAt",
      (SELECT count(*)::int FROM "WorkspaceMember" m2 WHERE m2."workspaceId" = w."id") AS "members",
      (SELECT count(*)::int FROM "ShoppingList" l WHERE l."workspaceId" = w."id") AS "lists",
      ${planFactsJsonSql("s", "bp")} AS "plan"
    FROM "WorkspaceMember" m
    JOIN "Workspace" w ON w."id" = m."workspaceId"
    LEFT JOIN "Subscription" s ON s."workspaceId" = w."id"
    LEFT JOIN "BillingPurchase" bp ON bp."id" = s."activePurchaseId"
    WHERE m."userId" = ${id}
    ORDER BY m."joinedAt", w."id"`;

  const person: PersonFacts = {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    lastNameInitial: row.lastNameInitial,
    accountTag: row.accountTag,
    accountTagSetAt: row.accountTagSetAt,
    accountTagSetBy:
      row.setById && row.setByEmail
        ? {
            id: row.setById,
            email: row.setByEmail,
            displayName: row.setByDisplayName,
            lastNameInitial: row.setByLastNameInitial,
          }
        : null,
    admin: row.platformRole === "ADMIN",
    locale: row.locale,
    createdAt: row.createdAt,
    lastActiveAt: row.lastActiveAt,
    platform: row.platform?.toLowerCase() ?? null,
    version: row.version,
    firstPlatform: row.firstPlatform?.toLowerCase() ?? null,
    lists: row.lists,
    items: row.items,
    ai: row.ai,
    finishedShopping: row.finishedShopping,
    invitesSent: row.invitesSent,
    activeDays: row.activeDays,
    activityDataSince: row.activityDataSince,
    firstList: row.firstListAt ? { at: row.firstListAt, items: row.firstListItems ?? 0 } : null,
    firstAi: row.firstAiAt
      ? {
          at: row.firstAiAt,
          source: row.firstAiSource,
          items: row.firstAiItems,
          status: row.firstAiStatus,
        }
      : null,
    firstShopping: row.firstShoppingAt
      ? {
          at: row.firstShoppingAt,
          bought: row.firstShoppingBought ?? 0,
          total: row.firstShoppingTotal ?? 0,
        }
      : null,
  };

  const homes: PersonHome[] = homeRows.map((home) => {
    const facts = planFactsFromJson(home.plan);
    const plan = planKind(facts, now);
    return {
      id: home.id,
      name: home.name,
      role: home.role,
      joinedAt: home.joinedAt,
      createdAt: home.createdAt,
      members: home.members,
      lists: home.lists,
      plan,
      planEnds: planEnd(plan, facts),
    };
  });

  return { person, homes };
}
