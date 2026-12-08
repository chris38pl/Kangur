import { prisma } from "@/lib/prisma";
import { addDays, warsawDay } from "@/lib/admin/overviewRules";
import {
  accountTagLabel,
  avatarTone,
  deviceLabel,
  initials,
  NOW_WINDOW_MS,
  nowLabel,
  personName,
  SHOPPING_OPEN_MS,
  splitDevices,
  type DeviceSplit,
} from "@/lib/admin/presenceRules";

import { activityRows, countedAccount } from "./activity";
import { platformHintSql } from "./phone";

/** Most people listed under "Teraz w aplikacji"; the count above stays exact. */
const NOW_LIST_LIMIT = 12;

export type PresencePerson = {
  id: string;
  name: string;
  initials: string;
  tone: 0 | 1 | 2 | 3;
  tag: string | null;
  /** "iPhone, 1.0.10, robi zakupy". */
  meta: string;
  /** "teraz" or "3 min temu". */
  when: string;
};

export type Presence = {
  /** People with a request in the last 5 minutes. */
  nowCount: number;
  now: PresencePerson[];
  /** Different people active today, from Warsaw midnight. */
  todayCount: number;
  /** People active today and the 6 days before. */
  week: DeviceSplit;
};

type DeviceRow = { platform: string | null; version: string | null };

export async function getPresence(now: Date, includeTagged: boolean): Promise<Presence> {
  const today = warsawDay(now);
  const weekFrom = addDays(today, -6);
  const counted = countedAccount(includeTagged);
  const accountFilter = includeTagged ? {} : { accountTag: "regular" as const };
  const recentWhere = {
    lastSeenAt: { gte: new Date(now.getTime() - NOW_WINDOW_MS) },
    ...accountFilter,
  };

  const [nowCount, recent, todayRows, weekRows] = await Promise.all([
    prisma.user.count({ where: recentWhere }),
    prisma.user.findMany({
      where: recentWhere,
      orderBy: { lastSeenAt: "desc" },
      take: NOW_LIST_LIMIT,
      select: {
        id: true,
        email: true,
        displayName: true,
        lastNameInitial: true,
        accountTag: true,
        lastSeenAt: true,
        lastSeenPlatform: true,
        lastSeenAppVersion: true,
        shoppingSessions: {
          where: {
            finishedAt: null,
            startedAt: { gte: new Date(now.getTime() - SHOPPING_OPEN_MS) },
          },
          select: { id: true },
          take: 1,
        },
      },
    }),
    prisma.$queryRaw<{ n: number }[]>`
      WITH acts AS (${activityRows(today)})
      SELECT count(DISTINCT a.uid)::int AS n
      FROM acts a JOIN "User" p ON p."id" = a.uid
      WHERE a.day = ${today}::date AND ${counted}`,
    // The phone and version from the last request, else from the newest push device.
    // A phone request without a version header is app 1.0.8 (lib/clientVersion.ts).
    prisma.$queryRaw<DeviceRow[]>`
      WITH acts AS (${activityRows(weekFrom)}),
      active AS (SELECT DISTINCT a.uid FROM acts a WHERE a.day >= ${weekFrom}::date)
      SELECT
        coalesce(p."lastSeenPlatform", d."platform", ${platformHintSql("p")}) AS platform,
        coalesce(
          p."lastSeenAppVersion",
          d."appVersion",
          CASE WHEN p."lastSeenPlatform" IN ('ios', 'android') THEN '1.0.8' END
        ) AS version
      FROM active
      JOIN "User" p ON p."id" = active.uid
      LEFT JOIN LATERAL (
        SELECT pd."platform", pd."appVersion" FROM "PushDevice" pd
        WHERE pd."userId" = p."id" ORDER BY pd."lastSeenAt" DESC LIMIT 1
      ) d ON TRUE
      WHERE ${counted}`,
  ]);

  return {
    nowCount,
    now: recent.map((user) => {
      const name = personName(user);
      const device = deviceLabel(user.lastSeenPlatform, user.lastSeenAppVersion);
      const shopping = user.shoppingSessions.length > 0 ? "robi zakupy" : "";
      return {
        id: user.id,
        name,
        initials: initials(name),
        tone: avatarTone(user.id),
        tag: accountTagLabel(user.accountTag),
        meta: [device, shopping].filter(Boolean).join(", "),
        when: user.lastSeenAt ? nowLabel(user.lastSeenAt, now) : "",
      };
    }),
    todayCount: todayRows[0]?.n ?? 0,
    week: splitDevices(
      weekRows.map((row) => ({
        platform: row.platform?.toLowerCase() ?? null,
        version: row.version,
      })),
      process.env.APP_LATEST_VERSION?.trim() || null,
    ),
  };
}
