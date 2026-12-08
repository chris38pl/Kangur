import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { HouseholdCardScreen } from "@/components/admin/HouseholdCard";
import { requireAdminPage } from "@/features/admin/auth";
import { listEvents } from "@/features/admin/events";
import { loadHousehold } from "@/features/admin/household";
import { readId } from "@/lib/admin/listParams";

export const metadata: Metadata = { title: "Dom" };

/** Events on the card; the rest are one click away in "Co się działo". */
const CARD_EVENTS = 8;

type Params = Promise<{ id: string }>;

/** The household card: people, use, invitations, plan and manual Premium with its history. */
export default async function AdminHouseholdPage({ params }: { params: Params }) {
  await requireAdminPage();
  const id = readId((await params).id);
  if (!id) notFound();

  const now = new Date();
  const [card, events] = await Promise.all([
    loadHousehold(id, now),
    listEvents({ kind: null, tagged: "show", before: null, household: id, limit: CARD_EVENTS }),
  ]);
  if (!card) notFound();

  return <HouseholdCardScreen card={card} events={events.rows} now={now} />;
}
