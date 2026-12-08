import Link from "next/link";

import { StatGrid } from "@/components/admin/CardParts";
import { MoreLink, TableCard, TaggedSwitch } from "@/components/admin/TableParts";
import {
  aiHref,
  costFootnote,
  formatPln,
  freeAiNote,
  percentLabel,
  type AiLine,
  type AiQuery,
  type AiReport,
  type FreeAiSummary,
} from "@/lib/admin/aiRules";
import { householdHref } from "@/lib/admin/cardRules";
import { eventsHref } from "@/lib/admin/eventRules";
import { PERIOD_LABEL, PERIODS } from "@/lib/admin/overviewRules";

import { Icon } from "./icons";

/** Wczoraj, 7 dni, 28 dni: links, so the address keeps the period. */
function PeriodSwitch({ query }: { query: AiQuery }) {
  return (
    <nav aria-label="Okres" className="adm-segmented">
      {PERIODS.map((period) => (
        <Link
          key={period}
          href={aiHref(query, { period })}
          aria-current={period === query.period ? "true" : undefined}
          scroll={false}
        >
          {period === query.period ? <Icon name="check" size={18} strokeWidth={2} /> : null}
          {PERIOD_LABEL[period]}
        </Link>
      ))}
    </nav>
  );
}

/** Uses, added to a list, people and cost for each source or day. */
function LinesTable({ lines, first }: { lines: AiLine[]; first: string }) {
  return (
    <div className="adm-scroll-x">
      <table className="adm-table adm-card-table adm-ai-table">
        <thead>
          <tr>
            <th scope="col" style={{ paddingLeft: 0 }}>
              {first}
            </th>
            <th scope="col" className="num">
              Użycia
            </th>
            <th scope="col" className="num">
              Dodane do listy
            </th>
            <th scope="col" className="num">
              Osoby
            </th>
            <th scope="col" className="num">
              Koszt
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.key} data-empty={line.totals.uses === 0 ? "true" : undefined}>
              <th scope="row" className="adm-row-head" style={{ paddingLeft: 0 }}>
                {line.label}
              </th>
              <td className="num">{line.totals.uses}</td>
              <td className="num">
                {line.totals.uses > 0 ? percentLabel(line.totals.applied, line.totals.uses) : ""}
              </td>
              <td className="num">{line.totals.uses > 0 ? line.totals.people : ""}</td>
              <td className="num">{line.totals.uses > 0 ? formatPln(line.totals.costPln) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Free homes with little AI left: candidates for Premium. */
function FreeAiTable({ summary }: { summary: FreeAiSummary }) {
  return (
    <div className="adm-scroll-x">
      <table className="adm-table adm-card-table adm-ai-table">
        <thead>
          <tr>
            <th scope="col" style={{ paddingLeft: 0 }}>
              Dom
            </th>
            <th scope="col" className="num">
              Użyte
            </th>
            <th scope="col">Zostało</th>
            <th scope="col">Ostatnio AI</th>
          </tr>
        </thead>
        <tbody>
          {summary.homes.map((home) => (
            <tr key={home.id}>
              <td style={{ paddingLeft: 0 }}>
                <div className="adm-person-name">
                  <Link href={householdHref(home.id)} className="adm-name-link">
                    {home.name}
                  </Link>
                  {home.tags.map((tag) => (
                    <span key={tag} className="adm-tag">
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="adm-person-meta">{home.memberNames}</div>
              </td>
              <td className="num">{home.used}</td>
              <td>
                <span className="adm-badge" data-tone={home.done ? "danger" : "warn"}>
                  {home.left}
                </span>
              </td>
              <td className="adm-secondary">{home.lastAi}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "AI": how much it is used, what it costs, and Free homes near the end of their AI. */
export function AiScreen({
  query,
  report,
  free,
  stateLine,
}: {
  query: AiQuery;
  report: AiReport;
  free: FreeAiSummary;
  stateLine: string;
}) {
  const { totals } = report;
  const perUse = totals.uses > 0 ? totals.costPln / totals.uses : 0;

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>AI</h1>
          <p>
            Użycia AI z bazy i ich szacowany koszt, {report.range}. Same liczby, bez tego, co ktoś
            wpisał. {stateLine}
          </p>
        </div>
        <TaggedSwitch value={query.tagged} hrefFor={(tagged) => aiHref(query, { tagged })} />
      </div>

      <div className="adm-toolbar">
        <PeriodSwitch query={query} />
      </div>

      <section aria-labelledby="adm-ai-totals" className="adm-card adm-card-section">
        <div className="adm-card-section-head">
          <div>
            <h2 id="adm-ai-totals">{PERIOD_LABEL[query.period]}</h2>
            <p className="adm-card-note">Bez dzisiejszego dnia, jak na Przeglądzie.</p>
          </div>
          <MoreLink href={eventsHref({ kind: "ai", tagged: query.tagged, before: null, person: null, household: null })}>
            Każde użycie
          </MoreLink>
        </div>
        <StatGrid
          stats={[
            { label: "Użycia AI", value: String(totals.uses) },
            { label: "Osoby", value: String(totals.people) },
            { label: "Domy", value: String(totals.households) },
            { label: "Dodane do listy", value: percentLabel(totals.applied, totals.uses) },
            { label: "Koszt", value: formatPln(totals.costPln) },
            { label: "Na jedno użycie", value: totals.uses > 0 ? formatPln(perUse) : "brak" },
          ]}
        />
      </section>

      <div className="adm-row adm-ai-row">
        <div className="adm-ai-column">
          <TableCard
            id="adm-ai-sources"
            title="Skąd"
            note="Gdzie w aplikacji ktoś poprosił AI o listę."
          >
            <LinesTable lines={report.bySource} first="Funkcja" />
          </TableCard>
          <TableCard id="adm-ai-free" title="Darmowe AI się kończy" note={freeAiNote(free)}>
            {free.homes.length === 0 ? (
              <p className="adm-muted adm-empty">Żaden dom Free nie jest blisko końca darmowego AI.</p>
            ) : (
              <FreeAiTable summary={free} />
            )}
          </TableCard>
        </div>
        {report.byDay.length > 1 ? (
          <TableCard id="adm-ai-days" title="Dzień po dniu" note="Najnowszy dzień na górze.">
            <LinesTable lines={report.byDay} first="Dzień" />
          </TableCard>
        ) : null}
      </div>

      <p className="adm-side-note adm-secondary">{costFootnote(report.prices)}</p>
    </>
  );
}
