import type { Metadata } from "next";

import { ActivityScreen } from "@/components/admin/ActivityScreen";
import { requireAdminPage } from "@/features/admin/auth";
import { listEvents } from "@/features/admin/events";
import { EVENTS_PAGE_SIZE, readEventsQuery } from "@/lib/admin/eventRules";

export const metadata: Metadata = { title: "Aktywność" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** "Co się działo": events from the tables the app writes, newest first, 50 a page. */
export default async function AdminActivityPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const query = readEventsQuery(await searchParams);
  const page = await listEvents({
    kind: query.kind,
    tagged: query.tagged,
    before: query.before,
    limit: EVENTS_PAGE_SIZE,
  });
  return <ActivityScreen query={query} page={page} now={new Date()} />;
}
