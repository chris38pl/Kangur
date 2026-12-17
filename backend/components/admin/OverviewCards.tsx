/**
 * Two small cards on Przegląd under the chart: AI yesterday and feedback waiting for us.
 * Server components; the full pages are one click away.
 */

import Link from "@/components/admin/PanelLink";

import { CardSection, StatGrid } from "@/components/admin/CardParts";
import { MoreLink } from "@/components/admin/TableParts";
import { formatPln, type AiTotals } from "@/lib/admin/aiRules";

import { Icon } from "./icons";

/** "AI wczoraj": uses, people and the estimated cost. */
export function AiYesterdayCard({ totals, day, href }: { totals: AiTotals; day: string; href: string }) {
  return (
    <CardSection
      id="adm-ai-yesterday"
      title="AI wczoraj"
      note={day}
      icon={
        <span className="adm-card-icon" aria-hidden="true">
          <Icon name="sparkle" size={20} />
        </span>
      }
      action={<MoreLink href={href}>Więcej</MoreLink>}
    >
      <StatGrid
        stats={[
          { label: "Użycia", value: String(totals.uses) },
          { label: "Osoby", value: String(totals.people) },
          { label: "Koszt", value: formatPln(totals.costPln) },
        ]}
      />
    </CardSection>
  );
}

/** "Zgłoszenia": new ones and all still open, each a link to its list. */
export function FeedbackCountCard({
  fresh,
  open,
  freshHref,
  openHref,
}: {
  fresh: number;
  open: number;
  freshHref: string;
  openHref: string;
}) {
  return (
    <CardSection
      id="adm-feedback-count"
      title="Zgłoszenia"
      note="Błędy i pomysły z aplikacji."
      icon={
        <span className="adm-card-icon" aria-hidden="true">
          <Icon name="feedback" size={20} />
        </span>
      }
      action={<MoreLink href={openHref}>Otwórz</MoreLink>}
    >
      <div className="adm-stats-clip">
        <dl className="adm-stats">
          <div>
            <dt>Nowe</dt>
            <dd>
              <Link href={freshHref} className="adm-stat-link">
                {fresh}
              </Link>
            </dd>
          </div>
          <div>
            <dt>Otwarte</dt>
            <dd>
              <Link href={openHref} className="adm-stat-link">
                {open}
              </Link>
            </dd>
          </div>
        </dl>
      </div>
    </CardSection>
  );
}
