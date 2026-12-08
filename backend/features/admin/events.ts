import { Prisma } from "@prisma/client";

import {
  EVENT_KINDS,
  EVENT_TYPES,
  type EventCursor,
  type EventKind,
  type EventRow,
  type EventType,
} from "@/lib/admin/eventRules";
import type { TaggedFilter } from "@/lib/admin/listParams";
import type { DayKey } from "@/lib/admin/overviewRules";
import { prisma } from "@/lib/prisma";

import { testPurchaseSql } from "./plan";

/*
 * "Co się działo" is put together from the tables the app already writes: there is no
 * event log. Each source gives (key, at, type, actor_id, subject_id, household,
 * household_id, data).
 * subject_id decides the account switch: Premium grants have none, so they always show.
 * data holds counts and codes only, never list or product names.
 */

const ACCOUNTS = Prisma.sql`
  SELECT 'account:' || u."id" AS key, u."createdAt" AS at, 'account_created' AS type,
    u."id" AS actor_id, u."id" AS subject_id, fh."name" AS household, fh."id" AS household_id,
    jsonb_build_object(
      'platform', coalesce(
        (SELECT pd."platform" FROM "PushDevice" pd WHERE pd."userId" = u."id"
          ORDER BY pd."createdAt" LIMIT 1),
        u."lastSeenPlatform"
      ),
      'locale', u."locale"
    ) AS data
  FROM "User" u
  LEFT JOIN LATERAL (
    SELECT w."id", w."name" FROM "WorkspaceMember" m JOIN "Workspace" w ON w."id" = m."workspaceId"
    WHERE m."userId" = u."id" ORDER BY m."joinedAt", w."id" LIMIT 1
  ) fh ON TRUE`;

/** Homes added by hand. The home every account gets at sign-up is its creator's first. */
const HOUSEHOLDS = Prisma.sql`
  SELECT 'home:' || w."id" AS key, w."createdAt" AS at, 'household_created' AS type,
    w."createdByUserId" AS actor_id, w."createdByUserId" AS subject_id, w."name" AS household, w."id" AS household_id,
    jsonb_build_object(
      'members', (SELECT count(*) FROM "WorkspaceMember" m WHERE m."workspaceId" = w."id")
    ) AS data
  FROM "Workspace" w
  WHERE EXISTS (
    SELECT 1 FROM "Workspace" w0
    WHERE w0."createdByUserId" = w."createdByUserId"
      AND (w0."createdAt", w0."id") < (w."createdAt", w."id")
  )`;

/** Someone joined a home they did not create; the invitation accepted at that moment, if any. */
const JOINS = Prisma.sql`
  SELECT 'join:' || m."id" AS key, m."joinedAt" AS at, 'member_joined' AS type,
    m."userId" AS actor_id, m."userId" AS subject_id, w."name" AS household, w."id" AS household_id,
    jsonb_build_object(
      'members', (SELECT count(*) FROM "WorkspaceMember" m2 WHERE m2."workspaceId" = m."workspaceId"),
      'via', inv."kind"::text,
      'inviterEmail', iu."email",
      'inviterDisplayName', iu."displayName",
      'inviterLastNameInitial', iu."lastNameInitial"
    ) AS data
  FROM "WorkspaceMember" m
  JOIN "Workspace" w ON w."id" = m."workspaceId"
  LEFT JOIN LATERAL (
    SELECT i."kind", i."invitedByUserId" FROM "Invitation" i
    WHERE i."workspaceId" = m."workspaceId" AND i."status" = 'accepted'
      AND i."acceptedAt" BETWEEN m."joinedAt" - interval '2 minutes'
        AND m."joinedAt" + interval '2 minutes'
    ORDER BY abs(extract(epoch FROM i."acceptedAt" - m."joinedAt")) LIMIT 1
  ) inv ON TRUE
  LEFT JOIN "User" iu ON iu."id" = inv."invitedByUserId"
  WHERE m."userId" <> w."createdByUserId"`;

const INVITATIONS = Prisma.sql`
  SELECT 'invite:' || i."id" AS key, i."createdAt" AS at, 'invitation_created' AS type,
    i."invitedByUserId" AS actor_id, i."invitedByUserId" AS subject_id, w."name" AS household, w."id" AS household_id,
    jsonb_build_object(
      'via', i."kind"::text,
      'status', i."status"::text,
      'expiresAt', i."expiresAt"
    ) AS data
  FROM "Invitation" i JOIN "Workspace" w ON w."id" = i."workspaceId"`;

/**
 * Lists, except the ones "Nie było" made (the carry-over says it). An AI run on the list
 * from 10 minutes before to 5 after means the list came from AI: history proposals come
 * before their list, the others just after it.
 */
const LISTS = Prisma.sql`
  SELECT 'list:' || l."id" AS key, l."createdAt" AS at, 'list_created' AS type,
    l."createdByUserId" AS actor_id, l."createdByUserId" AS subject_id, w."name" AS household, w."id" AS household_id,
    jsonb_build_object(
      'items', (SELECT count(*) FROM "ShoppingItem" it
        WHERE it."listId" = l."id" AND it."status" <> 'removed'),
      'first', NOT EXISTS (
        SELECT 1 FROM "ShoppingList" l0
        WHERE l0."createdByUserId" = l."createdByUserId"
          AND (l0."createdAt", l0."id") < (l."createdAt", l."id")
      ),
      'deleted', l."status" = 'deleted',
      'aiSource', (SELECT r."source"::text FROM "AiProposalRun" r
        WHERE r."listId" = l."id"
          AND r."createdAt" BETWEEN l."createdAt" - interval '10 minutes'
            AND l."createdAt" + interval '5 minutes'
        ORDER BY r."createdAt" LIMIT 1)
    ) AS data
  FROM "ShoppingList" l JOIN "Workspace" w ON w."id" = l."workspaceId"
  WHERE NOT EXISTS (
    SELECT 1 FROM "ShoppingListCarryOver" c WHERE c."targetListId" = l."id" AND c."createdNew"
  )`;

const CARRY_OVERS = Prisma.sql`
  SELECT 'carry:' || c."id" AS key, c."createdAt" AS at, 'carry_over' AS type,
    c."actorUserId" AS actor_id, c."actorUserId" AS subject_id, w."name" AS household, w."id" AS household_id,
    jsonb_build_object('items', c."itemCount", 'createdNew', c."createdNew") AS data
  FROM "ShoppingListCarryOver" c
  JOIN "ShoppingList" t ON t."id" = c."targetListId"
  JOIN "Workspace" w ON w."id" = t."workspaceId"`;

/** History proposals keep their products in `items`, the others in `operations`. */
const AI_RUNS = Prisma.sql`
  SELECT 'ai:' || r."id" AS key, r."createdAt" AS at, 'ai_run' AS type,
    r."userId" AS actor_id, r."userId" AS subject_id, w."name" AS household, w."id" AS household_id,
    jsonb_build_object(
      'source', r."source"::text,
      'status', r."status"::text,
      'items', CASE
        WHEN jsonb_typeof(r."proposal"->'operations') = 'array'
          THEN jsonb_array_length(r."proposal"->'operations')
        WHEN jsonb_typeof(r."proposal"->'items') = 'array'
          THEN jsonb_array_length(r."proposal"->'items')
      END
    ) AS data
  FROM "AiProposalRun" r JOIN "Workspace" w ON w."id" = r."workspaceId"`;

const SHOPPING_STARTED = Prisma.sql`
  SELECT 'shop:' || s."id" AS key, s."startedAt" AS at, 'shopping_started' AS type,
    s."actorUserId" AS actor_id, s."actorUserId" AS subject_id, w."name" AS household, w."id" AS household_id,
    jsonb_build_object(
      'items', (SELECT count(*) FROM "ShoppingItem" it
        WHERE it."listId" = s."listId" AND it."status" <> 'removed')
    ) AS data
  FROM "ShoppingSession" s JOIN "Workspace" w ON w."id" = s."workspaceId"`;

/** Counts are the list's products now: a list is usually shopped once. */
const SHOPPING_FINISHED = Prisma.sql`
  SELECT 'done:' || s."id" AS key, s."finishedAt" AS at, 'shopping_finished' AS type,
    s."actorUserId" AS actor_id, s."actorUserId" AS subject_id, w."name" AS household, w."id" AS household_id,
    jsonb_build_object(
      'bought', (SELECT count(*) FROM "ShoppingItem" it
        WHERE it."listId" = s."listId" AND it."status" = 'bought'),
      'total', (SELECT count(*) FROM "ShoppingItem" it
        WHERE it."listId" = s."listId" AND it."status" <> 'removed'),
      'minutes', floor(extract(epoch FROM s."finishedAt" - s."startedAt") / 60)::int
    ) AS data
  FROM "ShoppingSession" s JOIN "Workspace" w ON w."id" = s."workspaceId"
  WHERE s."finishedAt" IS NOT NULL`;

const PURCHASES = Prisma.sql`
  SELECT 'buy:' || b."id" AS key, b."createdAt" AS at, 'purchase' AS type,
    b."userId" AS actor_id, b."userId" AS subject_id, w."name" AS household, w."id" AS household_id,
    jsonb_build_object(
      'provider', b."providerId"::text,
      'status', b."status"::text,
      'productId', b."productId",
      'expiresAt', b."expiresAt",
      'test', ${testPurchaseSql("b")}
    ) AS data
  FROM "BillingPurchase" b JOIN "Workspace" w ON w."id" = b."workspaceId"`;

const GRANTS = Prisma.sql`
  SELECT 'grant:' || g."id" AS key, g."createdAt" AS at, 'grant_created' AS type,
    g."grantedByUserId" AS actor_id, NULL::text AS subject_id, w."name" AS household, w."id" AS household_id,
    jsonb_build_object('endsAt', g."endsAt", 'note', g."note", 'by', g."grantedByName") AS data
  FROM "PremiumGrant" g JOIN "Workspace" w ON w."id" = g."workspaceId"`;

const REVOKES = Prisma.sql`
  SELECT 'revoke:' || g."id" AS key, g."revokedAt" AS at, 'grant_revoked' AS type,
    g."revokedByUserId" AS actor_id, NULL::text AS subject_id, w."name" AS household, w."id" AS household_id,
    '{}'::jsonb AS data
  FROM "PremiumGrant" g JOIN "Workspace" w ON w."id" = g."workspaceId"
  WHERE g."revokedAt" IS NOT NULL`;

const SOURCES: Record<EventKind, Prisma.Sql[]> = {
  konto: [ACCOUNTS],
  dom: [HOUSEHOLDS, JOINS, INVITATIONS],
  lista: [LISTS, CARRY_OVERS],
  ai: [AI_RUNS],
  zakupy: [SHOPPING_STARTED, SHOPPING_FINISHED],
  premium: [PURCHASES, GRANTS, REVOKES],
};

function taggedCondition(filter: TaggedFilter): Prisma.Sql {
  if (filter === "show") return Prisma.sql`TRUE`;
  if (filter === "only") {
    return Prisma.sql`(s."accountTag" IS NOT NULL AND s."accountTag" <> 'regular')`;
  }
  return Prisma.sql`(e.subject_id IS NULL OR s."accountTag" = 'regular')`;
}

type RawEvent = {
  key: string;
  at: Date;
  atText: string;
  type: string;
  household: string | null;
  data: unknown;
  actorId: string | null;
  actorEmail: string | null;
  actorDisplayName: string | null;
  actorLastNameInitial: string | null;
  actorTag: string | null;
  householdId: string | null;
};

export type EventsPage = {
  rows: EventRow[];
  /** True when there are older events than the last row. */
  more: boolean;
};

const EVENT_TYPE_SET: ReadonlySet<string> = new Set(EVENT_TYPES);

/**
 * Newest first, `limit` at most. `before` continues after a row shown earlier; `since`
 * keeps events from that Warsaw day on. `person` keeps what one person did or what
 * happened to the account, `household` what happened in one home; both show tagged
 * accounts too, since the card asked for them.
 */
export async function listEvents(options: {
  kind: EventKind | null;
  tagged: TaggedFilter;
  before: EventCursor | null;
  since?: DayKey;
  person?: string | null;
  household?: string | null;
  limit: number;
}): Promise<EventsPage> {
  const kinds = options.kind ? [options.kind] : EVENT_KINDS;
  const union = Prisma.join(
    kinds.flatMap((kind) => SOURCES[kind]),
    " UNION ALL ",
  );
  const conditions: Prisma.Sql[] = [Prisma.sql`e.at IS NOT NULL`];
  if (options.person) {
    conditions.push(Prisma.sql`(e.actor_id = ${options.person} OR e.subject_id = ${options.person})`);
  }
  if (options.household) conditions.push(Prisma.sql`e.household_id = ${options.household}`);
  if (!options.person && !options.household) conditions.push(taggedCondition(options.tagged));
  if (options.before) {
    conditions.push(
      Prisma.sql`(e.at, e.key) < (${options.before.atText}::timestamp, ${options.before.key})`,
    );
  }
  if (options.since) {
    conditions.push(
      Prisma.sql`e.at >= ((${options.since}::date)::timestamp AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'UTC'`,
    );
  }

  const rows = await prisma.$queryRaw<RawEvent[]>`
    WITH e AS (${union})
    SELECT
      e.key,
      e.at,
      to_char(e.at, 'YYYY-MM-DD"T"HH24:MI:SS.US') AS "atText",
      e.type,
      e.household,
      e.household_id AS "householdId",
      e.data,
      a."id" AS "actorId",
      a."email" AS "actorEmail",
      a."displayName" AS "actorDisplayName",
      a."lastNameInitial" AS "actorLastNameInitial",
      a."accountTag"::text AS "actorTag"
    FROM e
    LEFT JOIN "User" a ON a."id" = e.actor_id
    LEFT JOIN "User" s ON s."id" = e.subject_id
    WHERE ${Prisma.join(conditions, " AND ")}
    ORDER BY e.at DESC, e.key DESC
    LIMIT ${options.limit + 1}`;

  const events = rows.slice(0, options.limit).flatMap((row): EventRow[] => {
    if (!EVENT_TYPE_SET.has(row.type)) return [];
    return [
      {
        key: row.key,
        at: row.at,
        atText: row.atText,
        type: row.type as EventType,
        actor:
          row.actorId && row.actorEmail
            ? {
                id: row.actorId,
                email: row.actorEmail,
                displayName: row.actorDisplayName,
                lastNameInitial: row.actorLastNameInitial,
                accountTag: row.actorTag ?? "regular",
              }
            : null,
        household: row.household,
        householdId: row.householdId,
        data:
          row.data && typeof row.data === "object" && !Array.isArray(row.data)
            ? (row.data as Record<string, unknown>)
            : {},
      },
    ];
  });

  return { rows: events, more: rows.length > options.limit };
}
