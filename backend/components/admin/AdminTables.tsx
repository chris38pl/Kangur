/**
 * The "Ludzie", "Domy" and "Co się działo" tables. Server components, shared by the full
 * pages and the previews on Przegląd. Counts only: no list or product names anywhere.
 * On a phone each keeps its main column and the time; the rest goes under the name.
 */

import Link from "@/components/admin/PanelLink";

import { householdHref, personHref } from "@/lib/admin/cardRules";
import type { EventKind, EventView } from "@/lib/admin/eventRules";
import type { HouseholdSort, HouseholdView } from "@/lib/admin/householdRules";
import type { PeopleSort, PersonView } from "@/lib/admin/peopleRules";

import { Icon, type IconName } from "./icons";
import { FoldLine, PersonCell, PlanBadge, SortHeader } from "./TableParts";

/** Header links for a sortable table; a preview leaves them out. */
type Sorting<S extends string> = { sort: S; hrefFor: (sort: S) => string };

function header<S extends string>(sorting: Sorting<S> | undefined, sort: S) {
  return sorting
    ? { href: sorting.hrefFor(sort), active: sorting.sort === sort }
    : { href: undefined, active: false };
}

export function PeopleTable({
  rows,
  sorting,
}: {
  rows: PersonView[];
  sorting?: Sorting<PeopleSort>;
}) {
  return (
    <div className="adm-scroll-x">
      <table className="adm-table adm-data-table adm-fold" style={{ minWidth: 960 }}>
        <thead>
          <tr>
            <SortHeader
              label="Osoba"
              width="25%"
              first
              ascending
              className="adm-fold-main"
              {...header(sorting, "nazwa")}
            />
            <SortHeader
              label="Ostatnio"
              width="12%"
              className="adm-fold-end"
              {...header(sorting, "ostatnio")}
            />
            <SortHeader label="Telefon" width="13%" className="adm-wide-only" />
            <SortHeader label="Dom" width="15%" className="adm-wide-only" />
            <SortHeader
              label="Listy"
              width="7%"
              numeric
              className="adm-wide-only"
              {...header(sorting, "listy")}
            />
            <SortHeader
              label="AI"
              width="6%"
              numeric
              className="adm-wide-only"
              {...header(sorting, "ai")}
            />
            <SortHeader
              label="Plan"
              width="13%"
              className="adm-wide-only"
              {...header(sorting, "plan")}
            />
            <SortHeader
              label="Konto od"
              width="9%"
              className="adm-wide-only"
              {...header(sorting, "nowe")}
            />
          </tr>
        </thead>
        <tbody>
          {rows.map((person) => (
            <tr key={person.id}>
              <td className="adm-fold-main" style={{ paddingLeft: 0 }}>
                <PersonCell
                  name={person.name}
                  meta={person.email === person.name ? undefined : person.email}
                  initials={person.initials}
                  tone={person.tone}
                  tag={person.tag}
                  href={personHref(person.id)}
                  fold={[
                    <PlanBadge key="plan" plan={person.plan} label={person.planLabel} />,
                    person.device,
                  ]}
                />
              </td>
              <td className="adm-nowrap adm-fold-end">{person.lastActive}</td>
              <td className="adm-nowrap adm-secondary adm-wide-only">{person.device}</td>
              <td className="adm-secondary adm-wide-only">{person.homes}</td>
              <td className="num adm-wide-only">{person.lists}</td>
              <td className="num adm-wide-only">{person.ai}</td>
              <td className="adm-wide-only">
                <PlanBadge plan={person.plan} label={person.planLabel} />
              </td>
              <td className="adm-nowrap adm-secondary adm-wide-only">{person.joined}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HouseholdsTable({
  rows,
  sorting,
}: {
  rows: HouseholdView[];
  sorting?: Sorting<HouseholdSort>;
}) {
  return (
    <div className="adm-scroll-x">
      <table className="adm-table adm-data-table adm-fold" style={{ minWidth: 920 }}>
        <thead>
          <tr>
            <SortHeader
              label="Dom"
              width="31%"
              first
              ascending
              className="adm-fold-main"
              {...header(sorting, "nazwa")}
            />
            <SortHeader
              label="Osoby"
              width="7%"
              numeric
              className="adm-wide-only"
              {...header(sorting, "osoby")}
            />
            <SortHeader
              label="Listy"
              width="7%"
              numeric
              className="adm-wide-only"
              {...header(sorting, "listy")}
            />
            <SortHeader
              label="Zakupy"
              width="8%"
              numeric
              className="adm-wide-only"
              {...header(sorting, "zakupy")}
            />
            <SortHeader
              label="AI"
              width="6%"
              numeric
              className="adm-wide-only"
              {...header(sorting, "ai")}
            />
            <SortHeader
              label="Ostatnio"
              width="13%"
              className="adm-fold-end"
              {...header(sorting, "ostatnio")}
            />
            <SortHeader
              label="Plan"
              width="17%"
              className="adm-wide-only"
              {...header(sorting, "plan")}
            />
            <SortHeader
              label="Od"
              width="11%"
              className="adm-wide-only"
              {...header(sorting, "nowe")}
            />
          </tr>
        </thead>
        <tbody>
          {rows.map((home) => (
            <tr key={home.id}>
              <td className="adm-fold-main" style={{ paddingLeft: 0 }}>
                <div className="adm-home-cell">
                  <span className="adm-home-icon" aria-hidden="true">
                    <Icon name="home" size={18} />
                  </span>
                  <span className="adm-person">
                    <span className="adm-person-name">
                      <Link href={householdHref(home.id)} className="adm-ellipsis adm-name-link">
                        {home.name}
                      </Link>
                      {home.tags.map((tag) => (
                        <span key={tag} className="adm-tag">
                          {tag}
                        </span>
                      ))}
                    </span>
                    <span className="adm-person-meta adm-ellipsis">{home.memberNames}</span>
                    <FoldLine
                      parts={[
                        <PlanBadge
                          key="plan"
                          plan={home.plan}
                          label={home.planLabel}
                          end={home.planEnd}
                        />,
                      ]}
                    />
                  </span>
                </div>
              </td>
              <td className="num adm-wide-only">{home.memberCount}</td>
              <td className="num adm-wide-only">{home.lists}</td>
              <td className="num adm-wide-only">{home.finishedShopping}</td>
              <td className="num adm-wide-only">{home.ai}</td>
              <td className="adm-nowrap adm-fold-end">{home.lastActive}</td>
              <td className="adm-wide-only">
                <PlanBadge plan={home.plan} label={home.planLabel} end={home.planEnd} />
              </td>
              <td className="adm-nowrap adm-secondary adm-wide-only">{home.created}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const KIND_ICON: Record<EventKind, IconName> = {
  konto: "personAdd",
  dom: "link",
  lista: "list",
  ai: "sparkle",
  zakupy: "cart",
  premium: "star",
};

/** Who did it, with their label; a grant written in SQL before the panel has no one. */
function EventWho({ event }: { event: EventView }) {
  if (!event.who) return <span className="adm-secondary">Wpis sprzed panelu</span>;
  return (
    <span className="adm-person-name">
      {event.whoId ? (
        <Link href={personHref(event.whoId)} className="adm-ellipsis adm-name-link">
          {event.who}
        </Link>
      ) : (
        <span className="adm-ellipsis">{event.who}</span>
      )}
      {event.tag ? <span className="adm-tag">{event.tag}</span> : null}
    </span>
  );
}

type EventColumn = "who" | "household";

/** Share of the width for each column; a card leaves out the person or the household. */
const EVENT_WIDTH = { when: 13, who: 19, event: 25, household: 16, detail: 27 };

export function EventsTable({
  rows,
  hide = [],
}: {
  rows: EventView[];
  /** The person card leaves out "Osoba", the household card "Dom". */
  hide?: EventColumn[];
}) {
  const shown = (column: EventColumn) => !hide.includes(column);
  const total = Object.entries(EVENT_WIDTH)
    .filter(([column]) => !hide.includes(column as EventColumn))
    .reduce((sum, [, width]) => sum + width, 0);
  const width = (column: keyof typeof EVENT_WIDTH) =>
    `${Math.round((EVENT_WIDTH[column] / total) * 1000) / 10}%`;

  return (
    <div className="adm-scroll-x">
      <table
        className="adm-table adm-data-table adm-fold"
        style={{ minWidth: hide.length > 0 ? 600 : 880 }}
      >
        <thead>
          <tr>
            <SortHeader label="Kiedy" width={width("when")} first className="adm-wide-only" />
            {shown("who") ? (
              <SortHeader label="Osoba" width={width("who")} className="adm-wide-only" />
            ) : null}
            <SortHeader label="Zdarzenie" width={width("event")} className="adm-fold-main" />
            {shown("household") ? (
              <SortHeader label="Dom" width={width("household")} className="adm-wide-only" />
            ) : null}
            <SortHeader label="Szczegóły" width={width("detail")} className="adm-wide-only" />
            <th scope="col" className="adm-narrow-only adm-fold-end">
              Kiedy
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((event) => {
            const household =
              event.householdId && event.household ? (
                <Link href={householdHref(event.householdId)} className="adm-name-link">
                  {event.household}
                </Link>
              ) : (
                event.household
              );
            return (
              <tr key={event.key}>
                <td className="adm-nowrap adm-secondary adm-wide-only" style={{ paddingLeft: 0 }}>
                  {event.when}
                </td>
                {shown("who") ? (
                  <td className="adm-wide-only">
                    <EventWho event={event} />
                  </td>
                ) : null}
                <td className="adm-fold-main">
                  <span className="adm-event">
                    <span className="adm-event-icon" data-kind={event.kind} aria-hidden="true">
                      <Icon name={KIND_ICON[event.kind]} size={16} />
                    </span>
                    <span className="adm-event-text">
                      {event.label}
                      <FoldLine
                        parts={[
                          shown("who") ? <EventWho key="who" event={event} /> : null,
                          shown("household") ? household : null,
                          event.detail,
                        ]}
                      />
                    </span>
                  </span>
                </td>
                {shown("household") ? (
                  <td className="adm-secondary adm-wide-only">{household}</td>
                ) : null}
                <td className="adm-secondary adm-wide-only">{event.detail}</td>
                <td className="adm-nowrap adm-secondary adm-narrow-only adm-fold-end">
                  {event.when}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
