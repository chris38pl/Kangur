import { PrismaClient } from "@prisma/client";

import { databaseUrlWithLimits } from "@/lib/databaseUrl";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/** The same address with enough time for a sleeping database to wake up. */
const datasourceUrl = databaseUrlWithLimits(process.env.DATABASE_URL);

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient(datasourceUrl ? { datasourceUrl } : undefined);

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
