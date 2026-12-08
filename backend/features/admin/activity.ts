import { Prisma } from "@prisma/client";

import type { DayKey } from "@/lib/admin/overviewRules";

/**
 * Timestamps are stored in UTC without a zone. This gives the Warsaw calendar day.
 * `column` is a fixed column name from this file, never user input.
 */
export function warsawDayOf(column: string): Prisma.Sql {
  return Prisma.raw(`((${column} AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Warsaw')::date`);
}

/**
 * A safe lower bound for timestamps of `from` and later: Warsaw midnight is 1 or 2 hours
 * before UTC midnight, so one day earlier is enough.
 */
export function utcFloor(from: DayKey): Prisma.Sql {
  return Prisma.sql`(${from}::date - 1)::timestamp`;
}

/**
 * (person, Warsaw day) for everything that shows a person used Kangur that day, from `from`
 * on (some rows from the day before too: filter by day). UserActivityDay covers any
 * signed-in request since the admin panel data (XII 2026); the rest also covers the days
 * before it. Use inside `WITH acts AS (...)`.
 */
export function activityRows(from: DayKey): Prisma.Sql {
  const floor = utcFloor(from);
  return Prisma.sql`
    SELECT "userId" AS uid, "day" FROM "UserActivityDay" WHERE "day" >= ${from}::date
    UNION
    SELECT e."actorUserId", ${warsawDayOf('e."createdAt"')}
      FROM "ShoppingEvent" e WHERE e."createdAt" >= ${floor}
    UNION
    SELECT l."createdByUserId", ${warsawDayOf('l."createdAt"')}
      FROM "ShoppingList" l WHERE l."createdAt" >= ${floor}
    UNION
    SELECT i."addedByUserId", ${warsawDayOf('i."createdAt"')}
      FROM "ShoppingItem" i WHERE i."createdAt" >= ${floor}
    UNION
    SELECT r."userId", ${warsawDayOf('r."createdAt"')}
      FROM "AiProposalRun" r WHERE r."createdAt" >= ${floor}
    UNION
    SELECT s."actorUserId", ${warsawDayOf('s."startedAt"')}
      FROM "ShoppingSession" s WHERE s."startedAt" >= ${floor}
    UNION
    SELECT s."actorUserId", ${warsawDayOf('s."finishedAt"')}
      FROM "ShoppingSession" s WHERE s."finishedAt" >= ${floor}
    UNION
    SELECT u."id", ${warsawDayOf('u."createdAt"')}
      FROM "User" u WHERE u."createdAt" >= ${floor}`;
}

/**
 * Accounts the numbers count. Without the switch: only ordinary ones, not test accounts,
 * the owner's own or the store reviewers'. `p` is the "User" row.
 */
export function countedAccount(includeTagged: boolean): Prisma.Sql {
  return includeTagged ? Prisma.sql`TRUE` : Prisma.sql`p."accountTag" = 'regular'`;
}
