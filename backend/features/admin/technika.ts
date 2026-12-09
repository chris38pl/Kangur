import { analyticsEnvironment } from "@/lib/analytics/posthog";
import { postHogReader, runHogQL } from "@/lib/admin/posthogQuery";
import type { PeriodId } from "@/lib/admin/overviewRules";
import {
  hogQLTime,
  QUICK_CLOSE_MS,
  readTechRows,
  TECH_ALERT_PERIOD,
  techAlert,
  techIssues,
  techSince,
  techTotals,
  type PushDeviceCount,
  type TechAlert,
  type TechRow,
  type TechTotals,
} from "@/lib/admin/techRules";
import { prisma } from "@/lib/prisma";

/**
 * Two parts in one query, so PostHog runs one at a time for the panel:
 * - "issue": failures, grouped by what the event says, with the newest time;
 * - "step": the steps before an account and the notification counts.
 * Only this server's own environment (production on www, preview on staging). Counts and
 * codes only: no person, no e-mail, no list. `{since}` and `{env}` are PostHog placeholders;
 * the rest is fixed text.
 */
const TECH_QUERY = `
SELECT * FROM (
  SELECT
    'issue' AS part,
    event,
    multiIf(
      event = 'sign_up_failed', toString(properties.method),
      event = 'forgot_password_failed', toString(properties.step),
      event = 'push_registered', toString(properties.stage),
      event IN ('billing_purchase_failed', 'billing_restore_failed'), toString(properties.provider),
      event = 'ai_model_completed', if(toString(properties.ok) = 'false', 'failed', 'fallback'),
      event = 'ai_import_failed', toString(properties.source),
      ''
    ) AS kind,
    substring(toString(coalesce(properties.code, properties.clerk_code, '')), 1, 60) AS code,
    if(event = 'sign_up_failed', substring(toString(coalesce(properties.reason, '')), 1, 40), '') AS reason,
    toString(properties.$os) AS os,
    if(properties.$geoip_country_code = 'US', 1, 0) AS us,
    countIf(isNull(properties.elapsed_ms) OR toFloat(properties.elapsed_ms) < ${QUICK_CLOSE_MS}) AS quick,
    count() AS events,
    count(DISTINCT person_id) AS people,
    max(timestamp) AS last
  FROM events
  WHERE timestamp >= toDateTime({since}, 'UTC')
    AND properties.environment = {env}
    AND (
      event IN ('sign_up_failed', 'forgot_password_failed', 'billing_purchase_failed', 'billing_restore_failed')
      OR (event = 'push_registered' AND toString(properties.ok) = 'false')
      OR (event = 'ai_model_completed' AND (toString(properties.ok) = 'false' OR toString(properties.used_fallback) = 'true'))
      OR (event IN ('ai_import_failed', 'meal_proposal_failed') AND properties.$lib = 'posthog-react-native')
    )
  GROUP BY event, kind, code, reason, os, us
  UNION ALL
  SELECT
    'step' AS part,
    event,
    if(event = 'push_registered', if(toString(properties.ok) = 'true', 'ok', 'failed'), '') AS kind,
    '' AS code,
    '' AS reason,
    if(event IN ('push_registered', 'push_opened'), toString(properties.$os), '') AS os,
    0 AS us,
    0 AS quick,
    count() AS events,
    count(DISTINCT person_id) AS people,
    max(timestamp) AS last
  FROM events
  WHERE timestamp >= toDateTime({since}, 'UTC')
    AND properties.environment = {env}
    AND event IN ('auth_screen_viewed', 'sign_up_started', 'sign_up_failed', 'account_created', 'push_registered', 'push_opened')
  GROUP BY event, kind, os
)
LIMIT 500
`;

export type TechEvents =
  | { state: "ok"; rows: TechRow[]; fetchedAt: Date; environment: string }
  | { state: "off"; environment: string }
  | { state: "error"; detail: string; environment: string };

/** PostHog limits queries, and the numbers move slowly: one query per period per 10 minutes. */
const FRESH_MS = 10 * 60 * 1000;
/** A failure is asked again sooner. */
const RETRY_MS = 60 * 1000;

const cache = new Map<string, { until: number; events: Promise<TechEvents> }>();

async function queryTechEvents(period: PeriodId, environment: string): Promise<TechEvents> {
  const answer = await runHogQL(
    postHogReader(process.env),
    TECH_QUERY,
    { since: hogQLTime(techSince(new Date(), period)), env: environment },
    { name: "kangur-admin-technika" },
  );
  if (answer.state === "off") return { state: "off", environment };
  if (answer.state === "error") {
    console.warn("[admin] PostHog query failed", { detail: answer.detail });
    return { state: "error", detail: answer.detail, environment };
  }
  const rows = readTechRows(answer.columns, answer.rows);
  if (!rows) {
    console.warn("[admin] PostHog answer without the expected columns");
    return { state: "error", detail: "bad answer", environment };
  }
  return { state: "ok", rows, fetchedAt: new Date(), environment };
}

/**
 * Failure and step counts for the period, cached in this server instance. The menu mark,
 * the Przegląd card and the page share one query for the same period.
 */
export function loadTechEvents(period: PeriodId): Promise<TechEvents> {
  const environment = analyticsEnvironment();
  const key = `${environment}:${period}`;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.events;

  const events = queryTechEvents(period, environment);
  cache.set(key, { until: Date.now() + FRESH_MS, events });
  void events.then((result) => {
    if (result.state !== "ok") cache.set(key, { until: Date.now() + RETRY_MS, events });
  });
  return events;
}

export type TechGlance =
  | { state: "ok"; alert: TechAlert | null; totals: TechTotals }
  | { state: "off" | "error"; detail: string };

/** The last 24 hours in short: for the menu mark and the Przegląd card. */
export async function loadTechGlance(): Promise<TechGlance> {
  const events = await loadTechEvents(TECH_ALERT_PERIOD);
  if (events.state === "off") return { state: "off", detail: "" };
  if (events.state === "error") return { state: "error", detail: events.detail };
  const issues = techIssues(events.rows);
  return { state: "ok", alert: techAlert(issues), totals: techTotals(issues) };
}

/** Phones with notifications on, and those Expo turned off since `since`, by platform. */
export async function loadPushDevices(since: Date): Promise<PushDeviceCount[]> {
  const rows = await prisma.$queryRaw<{ platform: string; active: number; turnedOff: number }[]>`
    SELECT
      lower(coalesce("platform", '')) AS "platform",
      (count(*) FILTER (WHERE "disabledAt" IS NULL))::int AS "active",
      (count(*) FILTER (WHERE "disabledAt" >= ${since}))::int AS "turnedOff"
    FROM "PushDevice"
    GROUP BY 1`;
  return rows.map((row) => ({
    platform: row.platform,
    active: Number(row.active),
    turnedOff: Number(row.turnedOff),
  }));
}
