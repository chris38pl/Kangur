import type { Metadata } from "next";

import { AiScreen } from "@/components/admin/AiScreen";
import { loadAiRuns, loadFreeAiUsage } from "@/features/admin/ai";
import { requireAdminPage } from "@/features/admin/auth";
import { loadHouseholds } from "@/features/admin/households";
import { aiReport, freeAiSummary, periodDays, readAiQuery } from "@/lib/admin/aiRules";
import { stateTime, warsawDay } from "@/lib/admin/overviewRules";
import { getFreeLifetimeLimit } from "@/lib/aiCredits";

export const metadata: Metadata = { title: "AI" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * "AI": uses and their estimated cost over a period that ends yesterday (`?okres=1|7|28`,
 * 28 days by default), and Free homes with little AI left.
 */
export default async function AdminAiPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const query = readAiQuery(await searchParams);
  const now = new Date();
  const days = periodDays(warsawDay(now), query.period);
  const [runs, households, usage] = await Promise.all([
    loadAiRuns(days[0]!),
    loadHouseholds(now),
    loadFreeAiUsage(),
  ]);

  return (
    <AiScreen
      query={query}
      report={aiReport(runs, days, query.tagged)}
      free={freeAiSummary(households, usage, getFreeLifetimeLimit(), query.tagged, now)}
      stateLine={stateTime(now)}
    />
  );
}
