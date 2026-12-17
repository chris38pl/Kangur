import Link from "@/components/admin/PanelLink";

import type { HouseholdCard } from "@/features/admin/household";
import {
  householdChips,
  householdStart,
  householdStats,
  invitationsLabel,
  personHref,
  planLine,
  roleLabel,
  type HouseholdMemberFacts,
} from "@/lib/admin/cardRules";
import { eventsHref, eventView, type EventRow } from "@/lib/admin/eventRules";
import { ADMIN_HOUSEHOLDS } from "@/lib/admin/paths";
import { dateLabel } from "@/lib/admin/planRules";
import { premiumHistory, premiumPanel, termEndSentences } from "@/lib/admin/premiumRules";
import {
  accountTagLabel,
  avatarTone,
  deviceLabel,
  initials,
  lastSeenLabel,
  personName,
} from "@/lib/admin/presenceRules";

import { EventsTable } from "./AdminTables";
import { BackLink, CardHeader, CardSection, HistoryTable, KeyValues, StatGrid } from "./CardParts";
import { Icon } from "./icons";
import { PremiumPanel } from "./PremiumPanel";
import { MoreLink, PersonCell } from "./TableParts";

/** "Historia Premium tego domu": grants, their ends, store purchases and the start. */
export function PremiumHistory({ card, now }: { card: HouseholdCard; now: Date }) {
  const entries = premiumHistory(
    {
      createdAt: card.home.createdAt,
      creator: card.home.creator,
      grants: card.grants,
      purchases: card.purchases,
    },
    now,
  );
  return (
    <CardSection
      id="adm-history"
      title="Historia Premium tego domu"
      note="Kto i kiedy zmienił plan. Najnowsze na górze."
    >
      <HistoryTable entries={entries} />
    </CardSection>
  );
}

function MembersTable({ members, now }: { members: HouseholdMemberFacts[]; now: Date }) {
  return (
    <div className="adm-scroll-x">
      <table className="adm-table adm-data-table adm-fold" style={{ minWidth: 600 }}>
        <thead>
          <tr>
            <th scope="col" className="adm-fold-main" style={{ width: "34%", paddingLeft: 0 }}>
              Osoba
            </th>
            <th scope="col" className="adm-wide-only" style={{ width: "15%" }}>
              Rola
            </th>
            <th scope="col" className="adm-fold-end" style={{ width: "16%" }}>
              Ostatnio
            </th>
            <th scope="col" className="adm-wide-only" style={{ width: "18%" }}>
              Telefon
            </th>
            <th scope="col" className="adm-wide-only" style={{ width: "17%" }}>
              W domu od
            </th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => {
            const name = personName(member);
            const role = roleLabel(member.role);
            const device = deviceLabel(member.platform, member.version) || "nie wiadomo";
            return (
              <tr key={member.id}>
                <td className="adm-fold-main" style={{ paddingLeft: 0 }}>
                  <PersonCell
                    name={name}
                    meta={name === member.email ? undefined : member.email}
                    initials={initials(name)}
                    tone={avatarTone(member.id)}
                    tag={accountTagLabel(member.accountTag)}
                    href={personHref(member.id)}
                    fold={[role, device]}
                  />
                </td>
                <td className="adm-wide-only">{role}</td>
                <td className="adm-nowrap adm-fold-end">
                  {lastSeenLabel(member.lastActiveAt, now)}
                </td>
                <td className="adm-nowrap adm-secondary adm-wide-only">{device}</td>
                <td className="adm-nowrap adm-secondary adm-wide-only">
                  {dateLabel(member.joinedAt, now)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The household card: people, use in numbers, recent events, invitations, plan, and manual
 * Premium with its history.
 */
export function HouseholdCardScreen({
  card,
  events,
  now,
}: {
  card: HouseholdCard;
  events: EventRow[];
  now: Date;
}) {
  const { home } = card;
  const allEvents = eventsHref({
    kind: null,
    tagged: "hide",
    before: null,
    person: null,
    household: home.id,
  });

  return (
    <>
      <BackLink href={ADMIN_HOUSEHOLDS} label="Domy" />
      <CardHeader
        badge={
          <span className="adm-home-icon adm-home-icon-lg" aria-hidden="true">
            <Icon name="home" size={32} />
          </span>
        }
        title={home.name}
        subtitle={`Założony ${householdStart(home, now)}`}
        chips={householdChips(home, now)}
      />

      <div className="adm-columns">
        <div className="adm-col-main">
          <CardSection
            id="adm-use"
            title="Używanie"
            note="Panel pokazuje tylko liczby. Nazw list i produktów domu nie widać."
          >
            <StatGrid stats={householdStats(home)} />
          </CardSection>

          <CardSection id="adm-members" title="Osoby w domu">
            {home.members.length === 0 ? (
              <p className="adm-muted adm-empty">W tym domu nie ma już nikogo.</p>
            ) : (
              <MembersTable members={home.members} now={now} />
            )}
          </CardSection>

          <CardSection
            id="adm-events"
            title="Ostatnie zdarzenia"
            note="Same liczby, bez nazw list i produktów."
            footer={<MoreLink href={allEvents}>Wszystkie zdarzenia</MoreLink>}
          >
            {events.length === 0 ? (
              <p className="adm-muted adm-empty">Jeszcze nic się nie wydarzyło.</p>
            ) : (
              <EventsTable rows={events.map((row) => eventView(row, now))} hide={["household"]} />
            )}
          </CardSection>
        </div>

        <div className="adm-col-side">
          <CardSection id="adm-details" title="Szczegóły">
            <KeyValues
              rows={[
                { label: "Założony", value: householdStart(home, now) },
                {
                  label: "Kto założył",
                  value: home.creator ? (
                    <Link href={personHref(home.creator.id)} className="adm-name-link">
                      {personName(home.creator)}
                    </Link>
                  ) : (
                    "nie wiadomo"
                  ),
                },
                { label: "Zaproszenia", value: invitationsLabel(home.invitations) },
                { label: "Subskrypcja", value: planLine(home.plan, home.planEnds, now) },
              ]}
            />
          </CardSection>

          <PremiumPanel
            householdId={home.id}
            householdName={home.name}
            panel={premiumPanel({ ...home, grants: card.grants }, now)}
            termEnds={termEndSentences(now)}
          />
          <PremiumHistory card={card} now={now} />
        </div>
      </div>
    </>
  );
}
