import { Prisma } from "@prisma/client";

/**
 * The phone of a person when "ostatnio w aplikacji" (written since 8 XII 2026) and push devices
 * say nothing: the system of their newest shopping, else of their newest store purchase
 * (Apple: iPhone, Google: Android). Null when nothing says. `user` is a fixed "User" alias from
 * this folder, never user input.
 */
export function platformHintSql(user: string): Prisma.Sql {
  const userId = Prisma.raw(`${user}."id"`);
  return Prisma.sql`coalesce(
    (SELECT hint_ss."clientPlatform" FROM "ShoppingSession" hint_ss
      WHERE hint_ss."actorUserId" = ${userId} AND hint_ss."clientPlatform" IN ('ios', 'android')
      ORDER BY hint_ss."startedAt" DESC LIMIT 1),
    (SELECT CASE hint_bp."providerId" WHEN 'apple' THEN 'ios' WHEN 'google' THEN 'android' END
      FROM "BillingPurchase" hint_bp
      WHERE hint_bp."userId" = ${userId} AND hint_bp."providerId" IN ('apple', 'google')
      ORDER BY hint_bp."createdAt" DESC LIMIT 1)
  )`;
}
