import { HouseholdsTable } from "@/components/admin/AdminTables";
import { RefreshStamp } from "@/components/admin/RefreshStamp";
import {
  ChipRow,
  Pager,
  TableCard,
  TableSearch,
  TaggedSwitch,
  type ChipLink,
} from "@/components/admin/TableParts";
import {
  hiddenHouseholdsSentence,
  householdsCount,
  householdsHref,
  householdView,
  type HouseholdQuery,
  type HouseholdsResult,
} from "@/lib/admin/householdRules";
import { taggedParam } from "@/lib/admin/listParams";
import { stateTime } from "@/lib/admin/overviewRules";
import { ADMIN_HOUSEHOLDS, INCLUDE_TAGGED_PARAM } from "@/lib/admin/paths";
import { PLAN_KINDS, PLAN_LABEL, PLAN_PARAM } from "@/lib/admin/planRules";

/** The "Domy" page from its query and the rows that fit it. */
export function HouseholdsScreen({
  query,
  result,
  now,
}: {
  query: HouseholdQuery;
  result: HouseholdsResult;
  now: Date;
}) {
  const sharedChip: ChipLink = {
    label: "Wspólne, 2 osoby i więcej",
    href: householdsHref(query, { shared: !query.shared }),
    on: query.shared,
    count: result.sharedCount,
  };
  const planChips: ChipLink[] = PLAN_KINDS.filter(
    (plan) => (result.planCounts.get(plan) ?? 0) > 0 || plan === query.plan,
  ).map((plan) => ({
    label: PLAN_LABEL[plan],
    href: householdsHref(query, { plan: plan === query.plan ? null : plan }),
    on: plan === query.plan,
    count: result.planCounts.get(plan) ?? 0,
  }));

  const filtered = query.q !== "" || query.plan !== null || query.shared;
  const summary = filtered
    ? `Pasuje ${result.total} z ${householdsCount(result.households)}.`
    : `${householdsCount(result.households)}.`;

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Domy</h1>
          <p>
            {summary} Każde konto dostaje swój dom przy zakładaniu, wspólne mają 2 osoby albo
            więcej.
          </p>
          <RefreshStamp label={stateTime(now)} at={now.getTime()} />
        </div>
        <TaggedSwitch value={query.tagged} hrefFor={(tagged) => householdsHref(query, { tagged })} />
      </div>

      <div className="adm-toolbar">
        <TableSearch
          action={ADMIN_HOUSEHOLDS}
          query={query.q}
          placeholder="Szukaj: nazwa domu, imię albo e-mail"
          clearHref={householdsHref(query, { q: "" })}
          keep={{
            sort: query.sort === "ostatnio" ? null : query.sort,
            wspolne: query.shared ? "1" : null,
            plan: query.plan ? PLAN_PARAM[query.plan] : null,
            [INCLUDE_TAGGED_PARAM]: taggedParam(query.tagged),
          }}
        />
        <ChipRow label="Wspólne domy" chips={[sharedChip]} />
        <ChipRow label="Plan" chips={planChips} />
      </div>

      <TableCard
        id="adm-homes-title"
        title={filtered ? `Wyniki: ${result.total}` : "Wszystkie domy"}
        note={hiddenHouseholdsSentence(result.hiddenTagged) || undefined}
        action={<Pager page={result} hrefFor={(page) => householdsHref(query, { page })} />}
      >
        {result.rows.length === 0 ? (
          <p className="adm-muted adm-empty">Żaden dom tu nie pasuje. Zmień filtry albo szukanie.</p>
        ) : (
          <HouseholdsTable
            rows={result.rows.map((row) => householdView(row, now))}
            sorting={{ sort: query.sort, hrefFor: (sort) => householdsHref(query, { sort }) }}
          />
        )}
      </TableCard>
    </>
  );
}
