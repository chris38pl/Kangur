import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PersonCardScreen } from "@/components/admin/PersonCard";
import { requireAdminPage } from "@/features/admin/auth";
import { listEvents } from "@/features/admin/events";
import { loadHousehold } from "@/features/admin/household";
import { loadPerson } from "@/features/admin/person";
import { readId } from "@/lib/admin/listParams";

export const metadata: Metadata = { title: "Osoba" };

/** Events on the card; the rest are one click away in "Co się działo". */
const CARD_EVENTS = 8;

type Params = Promise<{ id: string }>;

/** The person card: use, the steps taken in the app, households, tag and manual Premium. */
export default async function AdminPersonPage({ params }: { params: Params }) {
  await requireAdminPage();
  const id = readId((await params).id);
  if (!id) notFound();

  const now = new Date();
  const found = await loadPerson(id, now);
  if (!found) notFound();

  const onlyHome = found.homes.length === 1 ? found.homes[0] : undefined;
  const [single, events] = await Promise.all([
    onlyHome ? loadHousehold(onlyHome.id, now) : Promise.resolve(null),
    listEvents({ kind: null, tagged: "show", before: null, person: id, limit: CARD_EVENTS }),
  ]);

  return (
    <PersonCardScreen
      person={found.person}
      homes={found.homes}
      single={single}
      events={events.rows}
      now={now}
    />
  );
}
