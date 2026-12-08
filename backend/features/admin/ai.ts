import { Prisma } from "@prisma/client";

import type { AiRunRow, FreeAiUsage } from "@/lib/admin/aiRules";
import type { DayKey } from "@/lib/admin/overviewRules";
import { AI_USAGE_LIFETIME_PERIOD_START } from "@/lib/aiCredits";
import { prisma } from "@/lib/prisma";

import { utcFloor, warsawDayOf } from "./activity";

/**
 * One token count from a usage object: the Responses API name or the Chat Completions one,
 * else 0. Built from fixed text only.
 */
function tokenSql(usage: string, responsesName: string, chatName: string): string {
  const pick = (name: string) =>
    `CASE WHEN jsonb_typeof(${usage}->'${name}') = 'number' THEN (${usage}->'${name}')::numeric END`;
  return `coalesce(${pick(responsesName)}, ${pick(chatName)}, 0)`;
}

const USAGE = `r."rawResponse"->'usage'`;
/** A text run that found a dish asked the AI twice; ingestText.ts keeps the second answer here. */
const MEAL_USAGE = `r."rawResponse"->'kangur_meal_step'->'usage'`;

const INPUT_TOKENS = Prisma.raw(
  `(${tokenSql(USAGE, "input_tokens", "prompt_tokens")} + ${tokenSql(MEAL_USAGE, "input_tokens", "prompt_tokens")})::float8`,
);
const OUTPUT_TOKENS = Prisma.raw(
  `(${tokenSql(USAGE, "output_tokens", "completion_tokens")} + ${tokenSql(MEAL_USAGE, "output_tokens", "completion_tokens")})::float8`,
);

/**
 * AI uses from `first` on (some from the day before too: the rules filter by day), with their
 * Warsaw day, source, status and tokens. Nothing anyone typed and no proposal content.
 */
export async function loadAiRuns(first: DayKey): Promise<AiRunRow[]> {
  return prisma.$queryRaw<AiRunRow[]>`
    SELECT to_char(${warsawDayOf('r."createdAt"')}, 'YYYY-MM-DD') AS "day",
      r."source"::text AS "source", r."status"::text AS "status", r."model" AS "model",
      r."userId" AS "userId", r."workspaceId" AS "workspaceId",
      p."accountTag"::text AS "accountTag",
      ${INPUT_TOKENS} AS "inputTokens", ${OUTPUT_TOKENS} AS "outputTokens"
    FROM "AiProposalRun" r JOIN "User" p ON p."id" = r."userId"
    WHERE r."createdAt" >= ${utcFloor(first)}`;
}

/**
 * Each home's lifetime Free AI count, as lib/aiCredits.ts keeps it, with its newest AI use.
 * The plan decides who has a limit; the rules read it from the households.
 */
export async function loadFreeAiUsage(): Promise<FreeAiUsage[]> {
  const [usage, newest] = await Promise.all([
    prisma.aIUsage.findMany({
      where: { periodStart: AI_USAGE_LIFETIME_PERIOD_START },
      select: { workspaceId: true, aiCreditsUsed: true },
    }),
    prisma.aiProposalRun.groupBy({ by: ["workspaceId"], _max: { createdAt: true } }),
  ]);
  const lastAt = new Map(newest.map((row) => [row.workspaceId, row._max.createdAt]));
  return usage.map((row) => ({
    workspaceId: row.workspaceId,
    used: row.aiCreditsUsed,
    lastAt: lastAt.get(row.workspaceId) ?? null,
  }));
}
