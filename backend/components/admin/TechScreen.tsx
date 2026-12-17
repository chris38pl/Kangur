/**
 * "Technika": failures from PostHog and the phones that get notifications, the Przegląd card
 * and the mark in the menu. Server components; the data comes from features/admin/technika.ts.
 */

import { CardSection, KeyValues, StatGrid } from "@/components/admin/CardParts";
import { RefreshStamp } from "@/components/admin/RefreshStamp";
import { MoreLink, PeriodLinks, TableCard } from "@/components/admin/TableParts";
import type { TechEvents, TechGlance } from "@/features/admin/technika";
import { stateTime } from "@/lib/admin/overviewRules";
import {
  alertLabel,
  phonesLabel,
  postHogProblem,
  TECH_AREA_LABEL,
  TECH_PERIOD_LABEL,
  techHref,
  whenLabel,
  type TechAlert,
  type TechIssue,
  type TechPush,
  type TechQuery,
  type TechStep,
  type TechTotals,
} from "@/lib/admin/techRules";

import { Icon } from "./icons";

/**
 * What failed: the kind, where, how often, and when last. On a phone the phone-and-country
 * and people columns hide, and the phone and country go under the description.
 */
function IssuesTable({ issues }: { issues: TechIssue[] }) {
  return (
    <div className="adm-scroll-x">
      <table className="adm-table adm-card-table adm-tech-table">
        <thead>
          <tr>
            <th scope="col" style={{ paddingLeft: 0 }}>
              Co się nie udało
            </th>
            <th scope="col" className="adm-wide-only">
              Telefon i kraj
            </th>
            <th scope="col" className="num">
              Razy
            </th>
            <th scope="col" className="num adm-wide-only">
              Osoby
            </th>
            <th scope="col">Ostatnio</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue.key}>
              <td style={{ paddingLeft: 0 }}>
                <div className="adm-tech-what">
                  <span className="adm-badge" data-tone={issue.toCheck > 0 ? "warn" : undefined}>
                    {TECH_AREA_LABEL[issue.area]}
                  </span>
                  <span>{issue.what}</span>
                </div>
                <div className="adm-person-meta">
                  {issue.toCheck > 0 ? <strong>Do sprawdzenia: {issue.toCheck}. </strong> : null}
                  {issue.where ? <span className="adm-narrow-only">{issue.where}. </span> : null}
                  {issue.code || issue.reason ? (
                    <code className="adm-code">{[issue.code, issue.reason].filter(Boolean).join(", ")}</code>
                  ) : null}
                </div>
              </td>
              <td className="adm-secondary adm-wide-only">{issue.where}</td>
              <td className="num">{issue.events}</td>
              <td className="num adm-wide-only">{issue.people}</td>
              <td className="adm-secondary adm-tech-when">{whenLabel(issue.last)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PostHogNotice({ events }: { events: Exclude<TechEvents, { state: "ok" }> }) {
  return (
    <div className="adm-notice" data-tone="warn" role="status">
      <Icon name="warning" size={22} />
      <div>
        <div className="adm-notice-title">Brak liczb z PostHog</div>
        <div className="adm-notice-detail">
          {postHogProblem(events.state, events.state === "error" ? events.detail : "")} Telefony z
          powiadomieniami są z bazy, więc są aktualne.
        </div>
      </div>
    </div>
  );
}

function PushCard({ push, fromPostHog }: { push: TechPush; fromPostHog: boolean }) {
  const posthog = (value: string) => (fromPostHog ? value : "brak danych");
  return (
    <CardSection
      id="adm-tech-push"
      title="Powiadomienia"
      note="Telefony z bazy na żywo, zapisy i stuknięcia z PostHog za ten okres."
    >
      <KeyValues
        rows={[
          { label: "Telefony z powiadomieniami", value: phonesLabel(push.active) },
          { label: "Wyłączone przez Expo", value: String(push.turnedOff) },
          { label: "Zapisane telefony", value: posthog(phonesLabel(push.registered)) },
          { label: "Nieudane zapisy", value: posthog(String(push.registerFailed)) },
          { label: "Stuknięte powiadomienia", value: posthog(String(push.opened)) },
        ]}
      />
      <p className="adm-card-note">
        Expo wyłącza telefon, gdy ktoś usunął aplikację albo zabronił powiadomień.
      </p>
    </CardSection>
  );
}

/** "Technika": what failed in the period, and the notifications. */
export function TechScreen({
  query,
  events,
  issues,
  totals,
  steps,
  push,
  now,
}: {
  query: TechQuery;
  events: TechEvents;
  issues: TechIssue[];
  totals: TechTotals;
  steps: TechStep[];
  push: TechPush;
  /** When the page read the database: "Stan na …". */
  now: Date;
}) {
  const ok = events.state === "ok";
  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Technika</h1>
          <p>
            Co się nie udało w aplikacji i na serwerze: logowanie, powiadomienia, AI i zakupy. Same
            liczby i kody błędów.
          </p>
          <RefreshStamp label={stateTime(now)} at={now.getTime()} />
        </div>
      </div>

      <div className="adm-toolbar">
        <PeriodLinks
          current={query.period}
          labels={TECH_PERIOD_LABEL}
          hrefFor={(period) => techHref(query, { period })}
        />
      </div>

      {events.state !== "ok" ? <PostHogNotice events={events} /> : null}

      {ok ? (
        <>
          <section aria-labelledby="adm-tech-totals" className="adm-card adm-card-section">
            <div className="adm-card-section-head">
              <div>
                <h2 id="adm-tech-totals">Ostatnie {TECH_PERIOD_LABEL[query.period]}</h2>
                <p className="adm-card-note">
                  Do sprawdzenia są błędy, które nie zależą od osoby: model AI nie odpowiedział,
                  telefon nie zapisał się na powiadomienia, zakup się nie udał, okno Google lub
                  Apple zamknęło się poza USA w mniej niż 1,5 s.
                </p>
              </div>
            </div>
            <StatGrid
              stats={[
                { label: "Do sprawdzenia", value: String(totals.toCheck) },
                { label: "Nieudane logowania", value: String(totals.signInFailed) },
                { label: "W tym poza USA", value: String(totals.signInAbroad) },
                { label: "Błędy AI", value: String(totals.aiFailed) },
                { label: "Błędy powiadomień", value: String(totals.pushFailed) },
                { label: "Błędy zakupów", value: String(totals.billingFailed) },
              ]}
            />
          </section>

          <TableCard
            id="adm-tech-issues"
            title="Co się nie udało"
            note="Najpierw to, co trzeba sprawdzić, potem najnowsze. Z USA próbują recenzenci sklepów i roboty testowe Google Play."
          >
            {issues.length === 0 ? (
              <p className="adm-muted adm-empty">W tym okresie nic się nie zepsuło.</p>
            ) : (
              <IssuesTable issues={issues} />
            )}
          </TableCard>
        </>
      ) : null}

      <div className="adm-row adm-tech-row">
        {ok ? (
          <CardSection
            id="adm-tech-steps"
            title="Droga do konta"
            note="Osoby na każdym kroku przed kontem. Liczą się też te, które logują się ponownie."
          >
            <StatGrid
              stats={steps.map((step) => ({ label: step.label, value: String(step.people) }))}
            />
          </CardSection>
        ) : null}
        <PushCard push={push} fromPostHog={ok} />
      </div>

      <p className="adm-side-note adm-secondary">
        {ok
          ? `Zdarzenia z PostHog, środowisko ${events.environment}, pobrane ${whenLabel(events.fetchedAt)}. Serwer pyta PostHog najwyżej raz na 10 minut. `
          : ""}
        Liczą się wszystkie konta, także testowe i Twoje: błąd na koncie testowym to też błąd.
        PostHog liczy osoby po telefonach.
      </p>
    </>
  );
}

/** The mark next to "Technika" in the menu, when something needs a look. */
export function TechNavMark({ alert }: { alert: TechAlert }) {
  return (
    <span className="adm-nav-flag" role="img" aria-label={alertLabel(alert)} title={alert.text}>
      <Icon name="warning" size={18} strokeWidth={2} color="#8a5300" />
    </span>
  );
}

/** "Technika" on Przegląd: the last 24 hours in short. */
export function TechGlanceCard({ glance, href }: { glance: TechGlance | null; href: string }) {
  return (
    <CardSection
      id="adm-tech-glance"
      title="Technika"
      note="Ostatnie 24 godziny."
      icon={
        <span className="adm-card-icon" aria-hidden="true">
          <Icon name="pulse" size={20} />
        </span>
      }
      action={<MoreLink href={href}>Więcej</MoreLink>}
    >
      {glance === null ? (
        <p className="adm-muted">Sprawdzam PostHog…</p>
      ) : glance.state !== "ok" ? (
        <p className="adm-muted">{postHogProblem(glance.state, glance.detail)}</p>
      ) : (
        <>
          <StatGrid
            stats={[
              { label: "Do sprawdzenia", value: String(glance.totals.toCheck) },
              { label: "Nieudane logowania", value: String(glance.totals.signInFailed) },
              { label: "Błędy AI", value: String(glance.totals.aiFailed) },
            ]}
          />
          {glance.alert ? (
            <div className="adm-notice" data-tone="warn">
              <Icon name="warning" size={22} />
              <div className="adm-notice-detail">{glance.alert.text}.</div>
            </div>
          ) : (
            <div className="adm-notice" data-tone="ok">
              <Icon name="checkCircle" size={22} />
              <div className="adm-notice-detail">Nic do sprawdzenia.</div>
            </div>
          )}
        </>
      )}
    </CardSection>
  );
}
