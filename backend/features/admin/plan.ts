import { Prisma } from "@prisma/client";

import { jsonTime } from "@/lib/admin/eventRules";
import type { PlanFacts } from "@/lib/admin/planRules";

/**
 * True for an Apple Sandbox or Google test purchase; the same check as
 * isTestPurchasePayload in lib/admin/planRules.ts. `alias` is a fixed "BillingPurchase"
 * alias from this folder, never user input.
 */
export function testPurchaseSql(alias: string): Prisma.Sql {
  return Prisma.raw(
    `(coalesce(${alias}."payload"->>'environment' = 'Sandbox', FALSE) OR (${alias}."payload"->'testPurchase') IS NOT NULL)`,
  );
}

/**
 * A household's subscription as JSON for planKind: one value per row of
 * `"Subscription" <subscription>` joined with its active `"BillingPurchase" <purchase>`.
 * Null when the household has no subscription row.
 */
export function planFactsJsonSql(subscription: string, purchase: string): Prisma.Sql {
  return Prisma.sql`CASE WHEN ${Prisma.raw(`${subscription}."id"`)} IS NULL THEN NULL ELSE jsonb_build_object(
    'status', ${Prisma.raw(`${subscription}."status"`)}::text,
    'activePurchaseId', ${Prisma.raw(`${subscription}."activePurchaseId"`)},
    'currentPeriodEnd', ${Prisma.raw(`${subscription}."currentPeriodEnd"`)},
    'testPurchase', ${testPurchaseSql(purchase)}
  ) END`;
}

/** Reads what planFactsJsonSql wrote. */
export function planFactsFromJson(value: unknown): PlanFacts | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.status !== "string") return null;
  return {
    status: record.status,
    activePurchaseId: typeof record.activePurchaseId === "string" ? record.activePurchaseId : null,
    currentPeriodEnd: jsonTime(record.currentPeriodEnd),
    testPurchase: record.testPurchase === true,
  };
}
