import Link from "@/components/admin/PanelLink";

import { EventsTable } from "@/components/admin/AdminTables";
import { RefreshStamp } from "@/components/admin/RefreshStamp";
import {
  ChipRow,
  MoreLink,
  TableCard,
  TaggedSwitch,
  type ChipLink,
} from "@/components/admin/TableParts";
import type { EventsPage } from "@/features/admin/events";
import { householdHref, personHref } from "@/lib/admin/cardRules";
import {
  EVENT_KIND_LABEL,
  EVENT_KINDS,
  eventsHref,
  eventView,
  type EventsQuery,
} from "@/lib/admin/eventRules";
import { stateTime } from "@/lib/admin/overviewRules";

import { Icon } from "./icons";

const SCOPE_NOTE = {
  hide: "Bez kont testowych i Twoich. Ręczne Premium widać zawsze.",
  show: "Konta testowe i Twoje mają etykietę.",
  only: "Tylko konta testowe i Twoje.",
} as const;

/** One person or one household, from a card's "Wszystkie zdarzenia". */
type Focus = { label: string; name: string; note: string; cardHref: string; cardLabel: string };

function focusOf(
  query: EventsQuery,
  names: { person: string | null; household: string | null },
): Focus | null {
  if (query.person) {
    return {
      label: "Osoba",
      name: names.person ?? "Konto usunięte",
      note: "Zdarzenia tej osoby i te, które jej dotyczą, także z kont testowych.",
      cardHref: personHref(query.person),
      cardLabel: "Karta osoby",
    };
  }
  if (query.household) {
    return {
      label: "Dom",
      name: names.household ?? "Dom usunięty",
      note: "Zdarzenia w tym domu, także z kont testowych.",
      cardHref: householdHref(query.household),
      cardLabel: "Karta domu",
    };
  }
  return null;
}

/** "Co się działo" from its query and one page of events. */
export function ActivityScreen({
  query,
  page,
  filterNames,
  now,
}: {
  query: EventsQuery;
  page: EventsPage;
  filterNames: { person: string | null; household: string | null };
  now: Date;
}) {
  const last = page.rows[page.rows.length - 1];
  const focus = focusOf(query, filterNames);
  const kindChips: ChipLink[] = [
    { label: "Wszystko", href: eventsHref(query, { kind: null }), on: query.kind === null },
    ...EVENT_KINDS.map((kind) => ({
      label: EVENT_KIND_LABEL[kind],
      href: eventsHref(query, { kind }),
      on: query.kind === kind,
    })),
  ];
  const older = page.more && last ? eventsHref(query, { before: { atText: last.atText, key: last.key } }) : null;

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Co się działo</h1>
          <p>Zdarzenia z bazy, najnowsze na górze. Same liczby, bez nazw list i produktów.</p>
          <RefreshStamp label={stateTime(now)} at={now.getTime()} />
        </div>
        {focus ? null : (
          <TaggedSwitch value={query.tagged} hrefFor={(tagged) => eventsHref(query, { tagged })} />
        )}
      </div>

      <div className="adm-toolbar">
        {focus ? (
          <div role="group" aria-label={focus.label} className="adm-chip-group">
            <Link
              href={eventsHref(query, { person: null, household: null })}
              className="adm-chip"
              aria-current="true"
              title="Pokaż zdarzenia wszystkich"
            >
              <Icon name="check" size={18} strokeWidth={2} />
              {focus.name}
              <Icon name="close" size={16} strokeWidth={2} />
            </Link>
            <MoreLink href={focus.cardHref}>{focus.cardLabel}</MoreLink>
          </div>
        ) : null}
        <ChipRow label="Rodzaj zdarzeń" chips={kindChips} />
      </div>

      <TableCard
        id="adm-events-title"
        title={query.before ? "Starsze zdarzenia" : "Najnowsze zdarzenia"}
        note={focus ? focus.note : SCOPE_NOTE[query.tagged]}
        footer={
          query.before || older ? (
            <>
              {query.before ? (
                <Link href={eventsHref(query)} className="adm-button" data-variant="outline">
                  Najnowsze
                </Link>
              ) : (
                <span />
              )}
              {older ? (
                <Link href={older} className="adm-button" data-variant="outline">
                  Starsze
                </Link>
              ) : null}
            </>
          ) : undefined
        }
      >
        {page.rows.length === 0 ? (
          <p className="adm-muted adm-empty">Nic tu jeszcze nie ma.</p>
        ) : (
          <EventsTable rows={page.rows.map((row) => eventView(row, now))} />
        )}
      </TableCard>
    </>
  );
}
