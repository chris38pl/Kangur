import type { Metadata } from "next";

import { HouseholdsScreen } from "@/components/admin/HouseholdsScreen";
import { requireAdminPage } from "@/features/admin/auth";
import { loadHouseholds } from "@/features/admin/households";
import { readHouseholdQuery, selectHouseholds } from "@/lib/admin/householdRules";

export const metadata: Metadata = { title: "Domy" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Every household: its people, lists, shopping, AI, last action and plan. */
export default async function AdminHouseholdsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const query = readHouseholdQuery(await searchParams);
  const now = new Date();
  const result = selectHouseholds(await loadHouseholds(now), query);
  return <HouseholdsScreen query={query} result={result} now={now} />;
}
