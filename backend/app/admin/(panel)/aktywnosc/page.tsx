import type { Metadata } from "next";

import { ActivityScreen } from "@/components/admin/ActivityScreen";
import { requireAdminPage } from "@/features/admin/auth";
import { listEvents } from "@/features/admin/events";
import { householdLabel, personLabel } from "@/features/admin/names";
import { EVENTS_PAGE_SIZE, readEventsQuery } from "@/lib/admin/eventRules";

export const metadata: Metadata = { title: "Aktywność" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * "Co się działo": events from the tables the app writes, newest first, 50 a page. `?osoba=`
 * or `?dom=` (links from the cards) narrow it to one person or one household.
 */
export default async function AdminActivityPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const query = readEventsQuery(await searchParams);
  const [page, personName, householdName] = await Promise.all([
    listEvents({
      kind: query.kind,
      tagged: query.tagged,
      before: query.before,
      person: query.person,
      household: query.household,
      limit: EVENTS_PAGE_SIZE,
    }),
    query.person ? personLabel(query.person) : Promise.resolve(null),
    query.household ? householdLabel(query.household) : Promise.resolve(null),
  ]);
  return (
    <ActivityScreen
      query={query}
      page={page}
      filterNames={{ person: personName, household: householdName }}
      now={new Date()}
    />
  );
}
