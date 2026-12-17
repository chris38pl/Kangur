import { PeopleTable } from "@/components/admin/AdminTables";
import { RefreshStamp } from "@/components/admin/RefreshStamp";
import {
  ChipRow,
  Pager,
  TableCard,
  TableSearch,
  TaggedSwitch,
  type ChipLink,
} from "@/components/admin/TableParts";
import { taggedParam } from "@/lib/admin/listParams";
import { stateTime } from "@/lib/admin/overviewRules";
import { ADMIN_PEOPLE, INCLUDE_TAGGED_PARAM } from "@/lib/admin/paths";
import {
  accountsCount,
  hiddenAccountsSentence,
  PHONE_LABEL,
  PHONES,
  peopleHref,
  personView,
  type PeopleQuery,
  type PeopleResult,
} from "@/lib/admin/peopleRules";
import { PLAN_KINDS, PLAN_LABEL, PLAN_PARAM } from "@/lib/admin/planRules";

/** The "Ludzie" page from its query and the rows that fit it. */
export function PeopleScreen({
  query,
  result,
  now,
}: {
  query: PeopleQuery;
  result: PeopleResult;
  now: Date;
}) {
  const planChips: ChipLink[] = PLAN_KINDS.filter(
    (plan) => (result.planCounts.get(plan) ?? 0) > 0 || plan === query.plan,
  ).map((plan) => ({
    label: PLAN_LABEL[plan],
    href: peopleHref(query, { plan: plan === query.plan ? null : plan }),
    on: plan === query.plan,
    count: result.planCounts.get(plan) ?? 0,
  }));
  const phoneChips: ChipLink[] = PHONES.filter(
    (phone) => (result.phoneCounts.get(phone) ?? 0) > 0 || phone === query.phone,
  ).map((phone) => ({
    label: PHONE_LABEL[phone],
    href: peopleHref(query, { phone: phone === query.phone ? null : phone }),
    on: phone === query.phone,
    count: result.phoneCounts.get(phone) ?? 0,
  }));

  const filtered = query.q !== "" || query.plan !== null || query.phone !== null;
  const summary = filtered
    ? `Pasuje ${result.total} z ${accountsCount(result.accounts)}.`
    : `${accountsCount(result.accounts)}.`;

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Ludzie</h1>
          <p>
            {summary} Ostatnio znaczy ostatnie użycie: wejście do aplikacji, lista, produkt, AI
            albo zakupy.
          </p>
          <RefreshStamp label={stateTime(now)} at={now.getTime()} />
        </div>
        <TaggedSwitch value={query.tagged} hrefFor={(tagged) => peopleHref(query, { tagged })} />
      </div>

      <div className="adm-toolbar">
        <TableSearch
          action={ADMIN_PEOPLE}
          query={query.q}
          placeholder="Szukaj: imię, e-mail albo dom"
          clearHref={peopleHref(query, { q: "" })}
          keep={{
            sort: query.sort === "ostatnio" ? null : query.sort,
            telefon: query.phone,
            plan: query.plan ? PLAN_PARAM[query.plan] : null,
            [INCLUDE_TAGGED_PARAM]: taggedParam(query.tagged),
          }}
        />
        <ChipRow label="Plan" chips={planChips} />
        <ChipRow label="Telefon" chips={phoneChips} />
      </div>

      <TableCard
        id="adm-people-title"
        title={filtered ? `Wyniki: ${result.total}` : "Wszystkie konta"}
        note={hiddenAccountsSentence(result.hiddenTagged) || undefined}
        action={<Pager page={result} hrefFor={(page) => peopleHref(query, { page })} />}
      >
        {result.rows.length === 0 ? (
          <p className="adm-muted adm-empty">Nikogo tu nie ma. Zmień filtry albo szukanie.</p>
        ) : (
          <PeopleTable
            rows={result.rows.map((row) => personView(row, now))}
            sorting={{ sort: query.sort, hrefFor: (sort) => peopleHref(query, { sort }) }}
          />
        )}
      </TableCard>
    </>
  );
}
