import type { PersonRow } from "@/lib/admin/peopleRules";
import { bestPlan, planKind } from "@/lib/admin/planRules";
import { prisma } from "@/lib/prisma";

import { platformHintSql } from "./phone";
import { planFactsFromJson, planFactsJsonSql } from "./plan";

type RawPerson = {
  id: string;
  email: string;
  displayName: string | null;
  lastNameInitial: string | null;
  accountTag: string;
  createdAt: Date;
  lastActiveAt: Date | null;
  platform: string | null;
  version: string | null;
  homes: string[] | null;
  plans: unknown[] | null;
  lists: number;
  ai: number;
};

/**
 * Every account with what the "Ludzie" table shows, in one query. Filters, search and
 * order run in lib/admin/peopleRules.ts: a few thousand accounts are still a small answer.
 * Phone and version come from the last request, else from the newest push device. A phone
 * request without a version header is app 1.0.8 (lib/clientVersion.ts).
 */
export async function loadPeople(now: Date): Promise<PersonRow[]> {
  const rows = await prisma.$queryRaw<RawPerson[]>`
    WITH acts AS (
      SELECT "actorUserId" AS uid, max("createdAt") AS at FROM "ShoppingEvent" GROUP BY 1
      UNION ALL
      SELECT "createdByUserId", max("createdAt") FROM "ShoppingList" GROUP BY 1
      UNION ALL
      SELECT "addedByUserId", max("createdAt") FROM "ShoppingItem" GROUP BY 1
      UNION ALL
      SELECT "userId", max("createdAt") FROM "AiProposalRun" GROUP BY 1
      UNION ALL
      SELECT "actorUserId", max(coalesce("finishedAt", "startedAt")) FROM "ShoppingSession" GROUP BY 1
    ),
    last_act AS (SELECT uid, max(at) AS at FROM acts GROUP BY uid),
    lists AS (SELECT "createdByUserId" AS uid, count(*)::int AS n FROM "ShoppingList" GROUP BY 1),
    ai AS (SELECT "userId" AS uid, count(*)::int AS n FROM "AiProposalRun" GROUP BY 1)
    SELECT
      u."id",
      u."email",
      u."displayName",
      u."lastNameInitial",
      u."accountTag"::text AS "accountTag",
      u."createdAt",
      greatest(u."lastSeenAt", la.at, u."createdAt") AS "lastActiveAt",
      coalesce(u."lastSeenPlatform", d."platform", ${platformHintSql("u")}) AS "platform",
      coalesce(
        u."lastSeenAppVersion",
        d."appVersion",
        CASE WHEN u."lastSeenPlatform" IN ('ios', 'android') THEN '1.0.8' END
      ) AS "version",
      h.homes,
      h.plans,
      coalesce(l.n, 0) AS lists,
      coalesce(a.n, 0) AS ai
    FROM "User" u
    LEFT JOIN last_act la ON la.uid = u."id"
    LEFT JOIN lists l ON l.uid = u."id"
    LEFT JOIN ai a ON a.uid = u."id"
    LEFT JOIN LATERAL (
      SELECT pd."platform", pd."appVersion" FROM "PushDevice" pd
      WHERE pd."userId" = u."id" ORDER BY pd."lastSeenAt" DESC LIMIT 1
    ) d ON TRUE
    LEFT JOIN LATERAL (
      SELECT
        array_agg(w."name" ORDER BY m."joinedAt", w."id") AS homes,
        jsonb_agg(${planFactsJsonSql("s", "bp")}) FILTER (WHERE s."id" IS NOT NULL) AS plans
      FROM "WorkspaceMember" m
      JOIN "Workspace" w ON w."id" = m."workspaceId"
      LEFT JOIN "Subscription" s ON s."workspaceId" = w."id"
      LEFT JOIN "BillingPurchase" bp ON bp."id" = s."activePurchaseId"
      WHERE m."userId" = u."id"
    ) h ON TRUE`;

  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    lastNameInitial: row.lastNameInitial,
    accountTag: row.accountTag,
    createdAt: row.createdAt,
    lastActiveAt: row.lastActiveAt,
    platform: row.platform?.toLowerCase() ?? null,
    version: row.version,
    homes: row.homes ?? [],
    lists: row.lists,
    ai: row.ai,
    plan: bestPlan((row.plans ?? []).map((facts) => planKind(planFactsFromJson(facts), now))),
  }));
}
