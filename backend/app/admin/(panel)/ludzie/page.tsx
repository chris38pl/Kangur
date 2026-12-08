import type { Metadata } from "next";

import { PeopleScreen } from "@/components/admin/PeopleScreen";
import { requireAdminPage } from "@/features/admin/auth";
import { loadPeople } from "@/features/admin/people";
import { readPeopleQuery, selectPeople } from "@/lib/admin/peopleRules";

export const metadata: Metadata = { title: "Ludzie" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Every account: last use, phone, home, lists, AI and plan, with filters and order. */
export default async function AdminPeoplePage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const query = readPeopleQuery(await searchParams);
  const now = new Date();
  const result = selectPeople(await loadPeople(now), query);
  return <PeopleScreen query={query} result={result} now={now} />;
}
