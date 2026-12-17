"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";

import {
  chartBars,
  CHART_DAYS,
  dayLong,
  dayRange,
  dayShort,
  finding,
  formatDelta,
  formatNumber,
  METRIC_LABEL,
  METRICS,
  niceMax,
  PERIOD_LABEL,
  periodSentence,
  PERIODS,
  periodValue,
  type MetricId,
  type OverviewSeries,
  type PeriodId,
} from "@/lib/admin/overviewRules";
import { INCLUDE_TAGGED_PARAM } from "@/lib/admin/paths";

import { Icon } from "./icons";
import { RefreshStamp } from "./RefreshStamp";

/** Bars with a date under them: the first of each week and yesterday. */
const X_LABELS = [0, 7, 14, 21, CHART_DAYS - 1];

export function OverviewBoard({
  data,
  stateLine,
  stateAt,
  includeTagged,
  presence,
}: {
  data: OverviewSeries;
  /** "Stan na wt 8 XII, 8:12, bez kont testowych i Twoich." */
  stateLine: string;
  /** When the server read the data: a new value starts the hour to the next refresh. */
  stateAt: number;
  includeTagged: boolean;
  /** The "Teraz w aplikacji" card, rendered by the page. */
  presence: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [metric, setMetric] = useState<MetricId>("newAccounts");
  const [period, setPeriod] = useState<PeriodId>("1");
  const [view, setView] = useState<"chart" | "table">("chart");

  const toggleTagged = () => {
    const next = includeTagged ? pathname : `${pathname}?${INCLUDE_TAGGED_PARAM}=1`;
    startTransition(() => router.replace(next, { scroll: false }));
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Przegląd</h1>
          <p>{periodSentence(data.days, period)}</p>
          <RefreshStamp label={stateLine} at={stateAt} />
        </div>
        <div role="group" aria-label="Okres" className="adm-segmented">
          {PERIODS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === period}
              onClick={() => setPeriod(id)}
            >
              {id === period ? <Icon name="check" size={18} strokeWidth={2} /> : null}
              {PERIOD_LABEL[id]}
            </button>
          ))}
        </div>
      </div>

      <div role="toolbar" aria-label="Filtry" className="adm-chips">
        <button
          type="button"
          className="adm-chip"
          aria-pressed={includeTagged}
          aria-busy={pending}
          onClick={toggleTagged}
        >
          {includeTagged ? <Icon name="check" size={18} strokeWidth={2} /> : null}
          Pokaż konta testowe i moje
        </button>
      </div>

      <div className="adm-row">
        <section aria-labelledby="adm-chart-title" className="adm-card adm-chart-card">
          <div role="tablist" aria-label="Liczby" className="adm-tabs">
            {METRICS.map((id) => {
              const { value, delta } = periodValue(data, id, period);
              const change = formatDelta(delta);
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`adm-tab-${id}`}
                  aria-selected={id === metric}
                  aria-controls="adm-chart-panel"
                  className="adm-tab"
                  onClick={() => setMetric(id)}
                >
                  <span className="adm-tab-label">{METRIC_LABEL[id]}</span>
                  <span className="adm-tab-value">{formatNumber(value)}</span>
                  <span className="adm-delta" data-trend={change.trend}>
                    {change.trend === "flat" ? null : (
                      <Icon
                        name={change.trend === "up" ? "arrowUp" : "arrowDown"}
                        size={16}
                        strokeWidth={2.2}
                      />
                    )}
                    {change.text}
                  </span>
                </button>
              );
            })}
          </div>

          <MetricChart data={data} metric={metric} period={period} view={view} onView={setView} />
        </section>

        {presence}
      </div>
    </>
  );
}

function MetricChart({
  data,
  metric,
  period,
  view,
  onView,
}: {
  data: OverviewSeries;
  metric: MetricId;
  period: PeriodId;
  view: "chart" | "table";
  onView: (view: "chart" | "table") => void;
}) {
  const [hover, setHover] = useState(-1);
  const bars = chartBars(data, metric, period);
  const label = METRIC_LABEL[metric];
  const title = finding(data, metric);
  const range = bars.length > 0 ? dayRange(bars[0]!.day, bars[bars.length - 1]!.day) : "";
  const top = niceMax(Math.max(...bars.map((bar) => Math.max(bar.value, bar.average))));
  const height = (value: number) => (value / top) * 100;
  const averagePoints = bars
    .map((bar, i) => `${i + 0.5},${(100 - height(bar.average)).toFixed(2)}`)
    .join(" ");
  const hovered = hover >= 0 ? bars[hover] : undefined;

  return (
    <div className="adm-chart-body">
      <div className="adm-chart-head">
        <div>
          <h2 id="adm-chart-title">{title}</h2>
          <p className="adm-card-note">
            Dziennie od {range}. Ciemne słupki to wybrany okres.
          </p>
        </div>
        <div role="group" aria-label="Widok" className="adm-view-toggle">
          <button
            type="button"
            aria-label="Wykres"
            aria-pressed={view === "chart"}
            onClick={() => onView("chart")}
          >
            <Icon name="chart" />
          </button>
          <button
            type="button"
            aria-label="Tabela"
            aria-pressed={view === "table"}
            onClick={() => {
              setHover(-1);
              onView("table");
            }}
          >
            <Icon name="table" />
          </button>
        </div>
      </div>

      <div
        role="tabpanel"
        id="adm-chart-panel"
        aria-labelledby={`adm-tab-${metric}`}
        aria-describedby="adm-chart-title"
      >
        {view === "chart" ? (
          <>
            <div className="adm-plot">
              <div className="adm-y-axis" aria-hidden="true">
                <span style={{ top: 0 }}>{top}</span>
                <span style={{ top: "50%" }}>{top / 2}</span>
                <span style={{ top: "100%" }}>0</span>
              </div>
              <div
                className="adm-plot-area"
                role="img"
                aria-label={`${label}, dziennie od ${range}. Ostatni dzień: ${bars[bars.length - 1]?.value ?? 0}. Liczby dzień po dniu są w widoku tabeli.`}
              >
                <div className="adm-gridline" style={{ top: 0 }} aria-hidden="true" />
                <div className="adm-gridline" style={{ top: "50%" }} aria-hidden="true" />
                <div className="adm-gridline" data-base="true" style={{ bottom: 0 }} aria-hidden="true" />
                <div className="adm-bars" onMouseLeave={() => setHover(-1)} aria-hidden="true">
                  {bars.map((bar, i) => (
                    <div key={bar.day} className="adm-bar-slot" onMouseEnter={() => setHover(i)}>
                      <div
                        className="adm-bar"
                        data-selected={bar.selected}
                        style={{ height: `${height(bar.value)}%` }}
                      />
                      {i === bars.length - 1 ? (
                        <span
                          className="adm-bar-label"
                          style={{ bottom: `calc(${height(bar.value)}% + 4px)` }}
                        >
                          {bar.value}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
                <svg
                  className="adm-average"
                  viewBox={`0 0 ${bars.length} 100`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <polyline
                    points={averagePoints}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <polyline
                    points={averagePoints}
                    fill="none"
                    stroke="#3f4946"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                {hovered ? (
                  <div
                    className="adm-tooltip"
                    aria-hidden="true"
                    style={{
                      left: `${((hover + 0.5) / bars.length) * 100}%`,
                      transform: `translateX(${hover < 4 ? "-10%" : hover > bars.length - 5 ? "-90%" : "-50%"})`,
                    }}
                  >
                    <strong>{dayLong(hovered.day)}</strong>
                    {label}: {hovered.value}
                    <span>Średnia z 7 dni: {formatNumber(hovered.average)}</span>
                  </div>
                ) : null}
              </div>
            </div>
            <div className="adm-x-axis" aria-hidden="true">
              {X_LABELS.filter((i) => i < bars.length).map((i) => (
                <span key={i} style={{ left: `${((i + 0.5) / bars.length) * 100}%` }}>
                  {dayShort(bars[i]!.day)}
                </span>
              ))}
            </div>
          </>
        ) : (
          <div className="adm-day-table">
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: "50%" }}>
                    Dzień
                  </th>
                  <th scope="col" className="num" style={{ width: "25%" }}>
                    {label}
                  </th>
                  <th scope="col" className="num" style={{ width: "25%" }}>
                    Średnia z 7 dni
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...bars].reverse().map((bar) => (
                  <tr key={bar.day} data-selected={bar.selected}>
                    <th scope="row" style={{ fontWeight: 400, color: "#17201d" }}>
                      <span className="strong">{dayLong(bar.day)}</span>
                    </th>
                    <td className="num">
                      <span className="strong">{bar.value}</span>
                    </td>
                    <td className="num" style={{ color: "#3f4946" }}>
                      {formatNumber(bar.average)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="adm-legend-row">
        <div className="adm-legend">
          <span>
            <i style={{ background: "#1f7a6c" }} aria-hidden="true" />
            Wybrany okres
          </span>
          {period !== "28" ? (
            <span>
              <i style={{ background: "#a5d8cb" }} aria-hidden="true" />
              Wcześniej
            </span>
          ) : null}
          <span>
            <i
              style={{ width: 16, height: 2, borderRadius: 1, background: "#3f4946" }}
              aria-hidden="true"
            />
            Średnia z 7 dni
          </span>
        </div>
      </div>
    </div>
  );
}
