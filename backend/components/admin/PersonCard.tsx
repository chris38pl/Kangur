import Link from "@/components/admin/PanelLink";

import type { HouseholdCard } from "@/features/admin/household";
import {
  activeDaysNote,
  householdHref,
  personChips,
  personJourney,
  personStats,
  planLine,
  roleLabel,
  type PersonFacts,
  type PersonHome,
} from "@/lib/admin/cardRules";
import { eventsHref, eventView, type EventRow } from "@/lib/admin/eventRules";
import { ADMIN_PEOPLE } from "@/lib/admin/paths";
import { dateLabel, PLAN_LABEL } from "@/lib/admin/planRules";
import { premiumPanel, tagChangeSentence, termEndSentences } from "@/lib/admin/premiumRules";
import { avatarTone, initials, personName } from "@/lib/admin/presenceRules";

import { AccountTagControl } from "./AccountTagControl";
import { EventsTable } from "./AdminTables";
import { BackLink, CardHeader, CardSection, Journey, KeyValues, StatGrid } from "./CardParts";
import { PremiumHistory } from "./HouseholdCard";
import { Icon } from "./icons";
import { PremiumPanel } from "./PremiumPanel";
import { MoreLink, PlanBadge } from "./TableParts";

/** One of the person's households, with a link to its card. */
function HomeSummary({ home, now }: { home: PersonHome; now: Date }) {
  return (
    <CardSection
      id={`adm-home-${home.id}`}
      icon={
        <span className="adm-home-icon" aria-hidden="true">
          <Icon name="home" size={18} />
        </span>
      }
      title={
        <Link href={householdHref(home.id)} className="adm-name-link">
          {home.name}
        </Link>
      }
      action={<PlanBadge plan={home.plan} label={PLAN_LABEL[home.plan]} />}
      footer={<MoreLink href={householdHref(home.id)}>Karta domu</MoreLink>}
    >
      <KeyValues
        rows={[
          { label: "Rola", value: roleLabel(home.role) },
          { label: "Osoby", value: String(home.members) },
          { label: "Założony", value: dateLabel(home.createdAt, now) },
          { label: "Listy w domu", value: String(home.lists) },
          { label: "Subskrypcja", value: planLine(home.plan, home.planEnds, now) },
        ]}
      />
    </CardSection>
  );
}

/**
 * The person card: who, use in numbers, the steps taken in the app, recent events and the
 * households. With one household its Premium form and history sit here too.
 */
export function PersonCardScreen({
  person,
  homes,
  single,
  events,
  now,
}: {
  person: PersonFacts;
  homes: PersonHome[];
  /** The household's full card when the person has exactly one. */
  single: HouseholdCard | null;
  events: EventRow[];
  now: Date;
}) {
  const name = personName(person);
  const journey = personJourney(person, homes, now);
  const daysNote = activeDaysNote(person.activityDataSince, now);
  const allEvents = eventsHref({
    kind: null,
    tagged: "hide",
    before: null,
    person: person.id,
    household: null,
  });

  return (
    <>
      <BackLink href={ADMIN_PEOPLE} label="Ludzie" />
      <CardHeader
        badge={
          <span className="adm-avatar adm-avatar-lg" data-tone={avatarTone(person.id)} aria-hidden="true">
            {initials(name)}
          </span>
        }
        title={name}
        subtitle={name === person.email ? undefined : person.email}
        chips={personChips(person, now)}
        aside={
          <AccountTagControl
            personId={person.id}
            tag={person.accountTag}
            changed={tagChangeSentence(person.accountTagSetAt, person.accountTagSetBy, now)}
          />
        }
      />

      <div className="adm-columns">
        <div className="adm-col-main">
          <CardSection id="adm-use" title="Używanie" note={daysNote || undefined}>
            <StatGrid stats={personStats(person)} />
          </CardSection>

          <CardSection id="adm-journey" title="Droga w aplikacji" note={journey.summary}>
            <Journey steps={journey.steps} />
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
              <EventsTable rows={events.map((row) => eventView(row, now))} hide={["who"]} />
            )}
          </CardSection>
        </div>

        <div className="adm-col-side">
          {homes.length === 0 ? (
            <CardSection id="adm-homes" title="Dom">
              <p className="adm-muted">To konto nie ma teraz domu.</p>
            </CardSection>
          ) : null}
          {homes.map((home) => (
            <HomeSummary key={home.id} home={home} now={now} />
          ))}
          {single ? (
            <>
              <PremiumPanel
                householdId={single.home.id}
                householdName={single.home.name}
                panel={premiumPanel({ ...single.home, grants: single.grants }, now)}
                termEnds={termEndSentences(now)}
              />
              <PremiumHistory card={single} now={now} />
            </>
          ) : homes.length > 1 ? (
            <p className="adm-muted adm-side-note">
              Ręczne Premium dostaje cały dom. Przyznasz je na karcie domu.
            </p>
          ) : null}
        </div>
      </div>
    </>
  );
}
