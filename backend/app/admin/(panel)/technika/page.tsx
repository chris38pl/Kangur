import type { Metadata } from "next";

import { TechScreen } from "@/components/admin/TechScreen";
import { requireAdminPage } from "@/features/admin/auth";
import { loadPushDevices, loadTechEvents } from "@/features/admin/technika";
import { stateTime } from "@/lib/admin/overviewRules";
import {
  readTechQuery,
  signInSteps,
  techIssues,
  techPush,
  techSince,
  techTotals,
} from "@/lib/admin/techRules";

export const metadata: Metadata = { title: "Technika" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * "Technika": what failed in the last 24 hours, 7 or 28 days (`?okres=1|7|28`, 7 by default),
 * from PostHog, and the phones that get notifications, from the database.
 */
export default async function AdminTechPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const query = readTechQuery(await searchParams);
  const now = new Date();
  const [events, devices] = await Promise.all([
    loadTechEvents(query.period),
    loadPushDevices(techSince(now, query.period)),
  ]);
  const rows = events.state === "ok" ? events.rows : [];
  const issues = techIssues(rows);

  return (
    <TechScreen
      query={query}
      events={events}
      issues={issues}
      totals={techTotals(issues)}
      steps={signInSteps(rows)}
      push={techPush(devices, rows)}
      stateLine={stateTime(now)}
    />
  );
}
