import { prisma } from "@/lib/prisma";
import {
  daysEndingYesterday,
  METRICS,
  SERIES_DAYS,
  warsawDay,
  type MetricId,
  type OverviewSeries,
} from "@/lib/admin/overviewRules";

import { activityRows, countedAccount, utcFloor, warsawDayOf } from "./activity";

type DailyRow = { metric: MetricId; day: string; n: number };
type UniqueRow = { last7: number; prev7: number; last28: number; prev28: number };

/**
 * The five daily counts for the SERIES_DAYS days that end yesterday, in Warsaw days, and
 * how many different people were active over 7 and 28 days.
 */
export async function getOverviewSeries(
  now: Date,
  includeTagged: boolean,
): Promise<OverviewSeries> {
  const days = daysEndingYesterday(warsawDay(now), SERIES_DAYS);
  const first = days[0]!;
  const last = days[days.length - 1]!;
  const floor = utcFloor(first);
  const counted = countedAccount(includeTagged);

  const [daily, unique] = await Promise.all([
    prisma.$queryRaw<DailyRow[]>`
      WITH acts AS (${activityRows(first)})
      SELECT 'newAccounts' AS metric, to_char(x.day, 'YYYY-MM-DD') AS day, count(*)::int AS n
        FROM (SELECT ${warsawDayOf('p."createdAt"')} AS day FROM "User" p
              WHERE p."createdAt" >= ${floor} AND ${counted}) x
        WHERE x.day BETWEEN ${first}::date AND ${last}::date GROUP BY x.day
      UNION ALL
      SELECT 'newLists', to_char(x.day, 'YYYY-MM-DD'), count(*)::int
        FROM (SELECT ${warsawDayOf('l."createdAt"')} AS day FROM "ShoppingList" l
              JOIN "User" p ON p."id" = l."createdByUserId"
              WHERE l."createdAt" >= ${floor} AND ${counted}) x
        WHERE x.day BETWEEN ${first}::date AND ${last}::date GROUP BY x.day
      UNION ALL
      SELECT 'aiUses', to_char(x.day, 'YYYY-MM-DD'), count(*)::int
        FROM (SELECT ${warsawDayOf('r."createdAt"')} AS day FROM "AiProposalRun" r
              JOIN "User" p ON p."id" = r."userId"
              WHERE r."createdAt" >= ${floor} AND ${counted}) x
        WHERE x.day BETWEEN ${first}::date AND ${last}::date GROUP BY x.day
      UNION ALL
      SELECT 'finishedShopping', to_char(x.day, 'YYYY-MM-DD'), count(*)::int
        FROM (SELECT ${warsawDayOf('s."finishedAt"')} AS day FROM "ShoppingSession" s
              JOIN "User" p ON p."id" = s."actorUserId"
              WHERE s."finishedAt" >= ${floor} AND ${counted}) x
        WHERE x.day BETWEEN ${first}::date AND ${last}::date GROUP BY x.day
      UNION ALL
      SELECT 'activePeople', to_char(a.day, 'YYYY-MM-DD'), count(DISTINCT a.uid)::int
        FROM acts a JOIN "User" p ON p."id" = a.uid
        WHERE a.day BETWEEN ${first}::date AND ${last}::date AND ${counted}
        GROUP BY a.day`,
    prisma.$queryRaw<UniqueRow[]>`
      WITH acts AS (${activityRows(first)})
      SELECT
        (count(DISTINCT a.uid) FILTER (WHERE a.day > ${last}::date - 7))::int AS "last7",
        (count(DISTINCT a.uid) FILTER (WHERE a.day > ${last}::date - 14
                                         AND a.day <= ${last}::date - 7))::int AS "prev7",
        (count(DISTINCT a.uid) FILTER (WHERE a.day > ${last}::date - 28))::int AS "last28",
        (count(DISTINCT a.uid) FILTER (WHERE a.day <= ${last}::date - 28))::int AS "prev28"
      FROM acts a JOIN "User" p ON p."id" = a.uid
      WHERE a.day BETWEEN ${first}::date AND ${last}::date AND ${counted}`,
  ]);

  const index = new Map(days.map((day, i) => [day, i]));
  const series = Object.fromEntries(
    METRICS.map((metric) => [metric, new Array<number>(days.length).fill(0)]),
  ) as Record<MetricId, number[]>;
  for (const row of daily) {
    const i = index.get(row.day);
    if (i !== undefined && row.metric in series) series[row.metric][i] = row.n;
  }

  const u = unique[0] ?? { last7: 0, prev7: 0, last28: 0, prev28: 0 };
  return { days, series, uniquePeople: u };
}
