import type { Metadata } from "next";

import { OverviewBoard } from "@/components/admin/OverviewBoard";
import { PresenceCard } from "@/components/admin/PresenceCard";
import { requireAdminPage } from "@/features/admin/auth";
import { getOverviewSeries } from "@/features/admin/overview";
import { getPresence } from "@/features/admin/presence";
import { stateSentence } from "@/lib/admin/overviewRules";
import { INCLUDE_TAGGED_PARAM, readIncludeTagged } from "@/lib/admin/paths";

import { refreshPresence } from "./actions";

export const metadata: Metadata = { title: "Przegląd" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminOverviewPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const includeTagged = readIncludeTagged((await searchParams)[INCLUDE_TAGGED_PARAM]);
  const now = new Date();
  const [series, presence] = await Promise.all([
    getOverviewSeries(now, includeTagged),
    getPresence(now, includeTagged),
  ]);

  return (
    <OverviewBoard
      data={series}
      stateLine={stateSentence(now, includeTagged)}
      includeTagged={includeTagged}
      presence={
        <PresenceCard
          key={String(includeTagged)}
          initial={presence}
          includeTagged={includeTagged}
          refresh={refreshPresence}
        />
      }
    />
  );
}
