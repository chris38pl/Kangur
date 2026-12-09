import type { Metadata } from "next";
import { Suspense } from "react";

import { EventsTable, PeopleTable } from "@/components/admin/AdminTables";
import { OverviewBoard } from "@/components/admin/OverviewBoard";
import { AiYesterdayCard, FeedbackCountCard } from "@/components/admin/OverviewCards";
import { PresenceCard } from "@/components/admin/PresenceCard";
import { MoreLink, TableCard } from "@/components/admin/TableParts";
import { TechGlanceCard } from "@/components/admin/TechScreen";
import { loadAiRuns } from "@/features/admin/ai";
import { requireAdminPage } from "@/features/admin/auth";
import { listEvents } from "@/features/admin/events";
import { countFeedback } from "@/features/admin/feedback";
import { getOverviewSeries } from "@/features/admin/overview";
import { loadPeople } from "@/features/admin/people";
import { getPresence } from "@/features/admin/presence";
import { aiHref, aiReport, DEFAULT_AI_PERIOD, periodDays } from "@/lib/admin/aiRules";
import { eventsHref, eventView } from "@/lib/admin/eventRules";
import { feedbackHref, readFeedbackQuery } from "@/lib/admin/feedbackRules";
import type { TaggedFilter } from "@/lib/admin/listParams";
import { addDays, stateSentence, warsawDay } from "@/lib/admin/overviewRules";
import { INCLUDE_TAGGED_PARAM, readIncludeTagged } from "@/lib/admin/paths";
import {
  accountsCount,
  hiddenAccountsSentence,
  peopleHref,
  personView,
  readPeopleQuery,
  selectPeople,
} from "@/lib/admin/peopleRules";
import { TECH_ALERT_PERIOD, techHref } from "@/lib/admin/techRules";

import { refreshPresence } from "./actions";
import { TechGlanceSlot } from "./techSlots";

export const metadata: Metadata = { title: "Przegląd" };

/** Rows in the previews; the full tables are one click away. */
const PREVIEW_EVENTS = 8;
const PREVIEW_PEOPLE = 7;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminOverviewPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const includeTagged = readIncludeTagged((await searchParams)[INCLUDE_TAGGED_PARAM]);
  const tagged: TaggedFilter = includeTagged ? "show" : "hide";
  const now = new Date();
  const yesterday = periodDays(warsawDay(now), "1");
  const [series, presence, recent, people, aiRuns, feedback] = await Promise.all([
    getOverviewSeries(now, includeTagged),
    getPresence(now, includeTagged),
    listEvents({
      kind: null,
      tagged,
      before: null,
      since: addDays(warsawDay(now), -1),
      limit: PREVIEW_EVENTS,
    }),
    loadPeople(now),
    loadAiRuns(yesterday[0]!),
    countFeedback(includeTagged),
  ]);
  const ai = aiReport(aiRuns, yesterday, tagged);
  const feedbackQuery = { ...readFeedbackQuery({}), tagged };
  const peopleQuery = { ...readPeopleQuery({}), tagged };
  const topPeople = selectPeople(people, peopleQuery, PREVIEW_PEOPLE);
  const techLink = techHref({ period: TECH_ALERT_PERIOD });

  return (
    <>
      <OverviewBoard
        data={series}
        stateLine={stateSentence(now, includeTagged)}
        includeTagged={includeTagged}
        presence={
          <PresenceCard
            key={String(includeTagged)}
            initial={presence}
            includeTagged={includeTagged}
            refresh={refreshPresence}
          />
        }
      />

      <div className="adm-row adm-overview-cards">
        <AiYesterdayCard
          totals={ai.totals}
          day={ai.range}
          href={aiHref({ period: DEFAULT_AI_PERIOD, tagged }, { period: "1" })}
        />
        <FeedbackCountCard
          fresh={feedback.fresh}
          open={feedback.open}
          freshHref={feedbackHref(feedbackQuery, { scope: "nowe" })}
          openHref={feedbackHref(feedbackQuery)}
        />
        <Suspense fallback={<TechGlanceCard glance={null} href={techLink} />}>
          <TechGlanceSlot href={techLink} />
        </Suspense>
      </div>

      <TableCard
        id="adm-recent-title"
        title="Co się działo"
        note="Dziś i wczoraj, najnowsze na górze. Same liczby, bez nazw list i produktów."
        action={
          <MoreLink href={eventsHref({ kind: null, tagged, before: null, person: null, household: null })}>Cała aktywność</MoreLink>
        }
        footer={
          recent.more ? (
            <span className="adm-muted">
              {PREVIEW_EVENTS} najnowszych. Resztę pokazuje cała aktywność.
            </span>
          ) : undefined
        }
      >
        {recent.rows.length === 0 ? (
          <p className="adm-muted adm-empty">Dziś i wczoraj nic się nie działo.</p>
        ) : (
          <EventsTable rows={recent.rows.map((row) => eventView(row, now))} />
        )}
      </TableCard>

      <TableCard
        id="adm-people-preview-title"
        title="Ludzie"
        note="Ostatnio w aplikacji, najnowsi na górze."
        action={
          <MoreLink href={peopleHref(peopleQuery)}>
            Wszyscy, {accountsCount(topPeople.accounts)}
          </MoreLink>
        }
        footer={
          topPeople.hiddenTagged > 0 ? (
            <span className="adm-muted">{hiddenAccountsSentence(topPeople.hiddenTagged)}</span>
          ) : undefined
        }
      >
        <PeopleTable rows={topPeople.rows.map((row) => personView(row, now))} />
      </TableCard>
    </>
  );
}
