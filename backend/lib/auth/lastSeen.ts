import type { User } from "@prisma/client";

import { readClientVersion } from "@/lib/clientVersion";
import { prisma } from "@/lib/prisma";

import {
  isLastSeenFresh,
  LAST_SEEN_INTERVAL_MS,
  platformFromUserAgent,
} from "./lastSeenRules";

const INTERVAL = `${LAST_SEEN_INTERVAL_MS / 1000} seconds`;

/**
 * "Ostatnio w aplikacji" for the admin panel: time, system and app version on the user, and
 * today's row (Europe/Warsaw) in UserActivityDay. At most once per 2 minutes per person: the
 * time already on the user row skips the query, and the WHERE stops parallel requests that
 * all saw an old time. Plain SQL, so User.updatedAt (sent to the app in /me) stays as it is.
 * A failed write is logged and never fails the request.
 */
export async function recordLastSeen(
  user: Pick<User, "id" | "lastSeenAt">,
  request: Request,
): Promise<void> {
  if (isLastSeenFresh(user.lastSeenAt)) return;

  const platform = platformFromUserAgent(request.headers.get("user-agent"));
  const appVersion = readClientVersion(request);

  try {
    await prisma.$executeRaw`
      WITH touched AS (
        UPDATE "User"
        SET "lastSeenAt" = now() AT TIME ZONE 'UTC',
            "lastSeenPlatform" = ${platform},
            "lastSeenAppVersion" = ${appVersion}
        WHERE "id" = ${user.id}
          AND ("lastSeenAt" IS NULL
            OR "lastSeenAt" < (now() AT TIME ZONE 'UTC') - ${INTERVAL}::interval)
        RETURNING "id"
      )
      INSERT INTO "UserActivityDay" ("userId", "day")
      SELECT "id", (now() AT TIME ZONE 'Europe/Warsaw')::date FROM touched
      ON CONFLICT ("userId", "day") DO NOTHING`;
  } catch (error) {
    console.warn("[auth]", "LastSeenWriteFailed", {
      userId: user.id,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
