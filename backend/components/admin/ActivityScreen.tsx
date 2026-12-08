import Link from "next/link";

import { EventsTable } from "@/components/admin/AdminTables";
import { ChipRow, TableCard, TaggedSwitch, type ChipLink } from "@/components/admin/TableParts";
import type { EventsPage } from "@/features/admin/events";
import {
  EVENT_KIND_LABEL,
  EVENT_KINDS,
  eventsHref,
  eventView,
  type EventsQuery,
} from "@/lib/admin/eventRules";
import { stateTime } from "@/lib/admin/overviewRules";

const SCOPE_NOTE = {
  hide: "Bez kont testowych i Twoich. Ręczne Premium widać zawsze.",
  show: "Konta testowe i Twoje mają etykietę.",
  only: "Tylko konta testowe i Twoje.",
} as const;

/** "Co się działo" from its query and one page of events. */
export function ActivityScreen({
  query,
  page,
  now,
}: {
  query: EventsQuery;
  page: EventsPage;
  now: Date;
}) {
  const last = page.rows[page.rows.length - 1];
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
          <p>
            Zdarzenia z bazy, najnowsze na górze. Same liczby, bez nazw list i produktów.{" "}
            {stateTime(now)}
          </p>
        </div>
        <TaggedSwitch value={query.tagged} hrefFor={(tagged) => eventsHref(query, { tagged })} />
      </div>

      <div className="adm-toolbar">
        <ChipRow label="Rodzaj zdarzeń" chips={kindChips} />
      </div>

      <TableCard
        id="adm-events-title"
        title={query.before ? "Starsze zdarzenia" : "Najnowsze zdarzenia"}
        note={SCOPE_NOTE[query.tagged]}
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
