import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

import {
  LIST_CLEANUP_BATCH,
  idleCleanupWindow,
  parseCleanupSince,
  type CleanupWindow,
} from "./idleListCleanup";

export type Candidate = { id: string; lastAt: Date };

type Db = Pick<Prisma.TransactionClient, "$queryRaw" | "$executeRaw">;

export type IdleCleanupResult =
  | {
      ran: false;
      /** No LIST_CLEANUP_SINCE, or the release was less than a day ago. */
      reason: "no-start-date" | "not-yet";
    }
  | {
      ran: true;
      /** Lists that looked forgotten. */
      found: number;
      /** Lists moved to History (a list changed meanwhile is left alone). */
      closed: number;
      /** More lists wait for the next night. */
      more: boolean;
    };

/** Columns are UTC `timestamp`: compare with the same wall clock. */
function utc(date: Date): Prisma.Sql {
  return Prisma.sql`(${date.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;
}

/**
 * Active lists with at least one product, every product "Kupione" or "Nie było",
 * and the last change (list or product) inside the window.
 */
export async function findForgottenLists(
  db: Db,
  window: CleanupWindow,
  limit: number,
): Promise<Candidate[]> {
  return db.$queryRaw<Candidate[]>`
    SELECT l."id", GREATEST(l."updatedAt", MAX(i."updatedAt")) AS "lastAt"
    FROM "ShoppingList" l
    JOIN "ShoppingItem" i ON i."listId" = l."id" AND i."status" <> 'removed'
    WHERE l."status" = 'active'
    GROUP BY l."id", l."updatedAt"
    HAVING COUNT(*) FILTER (WHERE i."status" = 'pending') = 0
      AND GREATEST(l."updatedAt", MAX(i."updatedAt")) >= ${utc(window.from)}
      AND GREATEST(l."updatedAt", MAX(i."updatedAt")) < ${utc(window.to)}
    ORDER BY "lastAt" ASC
    LIMIT ${limit}`;
}

/**
 * Moves one list to History, quietly. Checked again inside the transaction: a tick,
 * a new product or a finish since the search wins, and the list stays as it is.
 * The list keeps its last change as its date (History is sorted by it), and every
 * trip left open on it ends at that moment, as the admin feed reads it.
 */
export async function closeForgottenList(
  tx: Db,
  candidate: Candidate,
  window: CleanupWindow,
): Promise<boolean> {
  const archived = await tx.$executeRaw`
    UPDATE "ShoppingList" l
    SET "status" = 'archived', "updatedAt" = ${utc(candidate.lastAt)}
    WHERE l."id" = ${candidate.id}
      AND l."status" = 'active'
      AND l."updatedAt" < ${utc(window.to)}
      AND EXISTS (
        SELECT 1 FROM "ShoppingItem" i
        WHERE i."listId" = l."id" AND i."status" <> 'removed'
      )
      AND NOT EXISTS (
        SELECT 1 FROM "ShoppingItem" i
        WHERE i."listId" = l."id"
          AND (i."status" = 'pending' OR i."updatedAt" >= ${utc(window.to)})
      )`;
  if (archived === 0) return false;

  await tx.$executeRaw`
    UPDATE "ShoppingSession"
    SET "finishedAt" = GREATEST("startedAt", ${utc(candidate.lastAt)})
    WHERE "listId" = ${candidate.id} AND "finishedAt" IS NULL`;
  return true;
}

/** One night's cleanup. No push, no notification, no event: the list just moves. */
export async function closeIdleFinishedLists(input: {
  now: Date;
  /** LIST_CLEANUP_SINCE: the release; lists last changed before it are left alone. */
  since: string | undefined;
  limit?: number;
}): Promise<IdleCleanupResult> {
  const window = idleCleanupWindow({ now: input.now, since: input.since });
  if (!window) {
    return {
      ran: false,
      reason: parseCleanupSince(input.since) ? "not-yet" : "no-start-date",
    };
  }

  const limit = input.limit ?? LIST_CLEANUP_BATCH;
  const candidates = await findForgottenLists(prisma, window, limit);
  let closed = 0;
  for (const candidate of candidates) {
    const done = await prisma.$transaction((tx) =>
      closeForgottenList(tx, candidate, window),
    );
    if (done) closed += 1;
  }
  return {
    ran: true,
    found: candidates.length,
    closed,
    more: candidates.length === limit,
  };
}
