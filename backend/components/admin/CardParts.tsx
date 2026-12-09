/**
 * Pieces of the person and household cards (makieta B2-Karta z 7 XII). Server components.
 * Counts only: no list or product names anywhere.
 */

import Link from "@/components/admin/PanelLink";
import type { ReactNode } from "react";

import { personHref, type InfoChip, type JourneyStep, type Stat } from "@/lib/admin/cardRules";
import type { HistoryEntry } from "@/lib/admin/premiumRules";

import { Icon } from "./icons";

/** "← Ludzie" above the card. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="adm-back">
      <Icon name="arrowLeft" size={20} strokeWidth={2} />
      {label}
    </Link>
  );
}

/** The avatar or icon, the name, a line under it, chips, and a control on the right. */
export function CardHeader({
  badge,
  title,
  subtitle,
  chips,
  aside,
}: {
  badge: ReactNode;
  title: string;
  subtitle?: string;
  chips: InfoChip[];
  aside?: ReactNode;
}) {
  return (
    <div className="adm-card-head">
      <div className="adm-card-who">
        {badge}
        <div className="adm-card-title">
          <h1>{title}</h1>
          {subtitle ? <p>{subtitle}</p> : null}
          {chips.length > 0 ? (
            <ul className="adm-info-chips" aria-label="Najważniejsze">
              {chips.map((chip) => (
                <li key={chip.text} className="adm-info-chip">
                  <Icon name={chip.icon} size={18} />
                  {chip.text}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      {aside}
    </div>
  );
}

/** A white card with a title, a line under it and an optional footer. */
export function CardSection({
  id,
  title,
  note,
  icon,
  action,
  children,
  footer,
}: {
  id: string;
  title: ReactNode;
  note?: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="adm-card adm-card-section">
      <div className="adm-card-section-head">
        {icon}
        <div>
          <h2 id={id}>{title}</h2>
          {note ? <p className="adm-card-note">{note}</p> : null}
        </div>
        {action}
      </div>
      {children}
      {footer ? <div className="adm-card-section-foot">{footer}</div> : null}
    </section>
  );
}

/** Big numbers in a row, label above. */
export function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <div className="adm-stats-clip">
      <dl className="adm-stats">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Label on the left, value on the right, a line between rows. */
export function KeyValues({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="adm-kv">
      {rows.map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "Droga w aplikacji": steps done get a filled mark, the rest an empty circle. */
export function Journey({ steps }: { steps: JourneyStep[] }) {
  return (
    <ol className="adm-journey">
      {steps.map((step, index) => {
        const next = steps[index + 1];
        return (
          <li key={step.key} data-done={step.done}>
            {next ? (
              <span className="adm-journey-line" data-done={step.done && next.done} aria-hidden="true" />
            ) : null}
            <span className="adm-journey-mark" aria-hidden="true">
              {step.done ? <Icon name="check" size={16} strokeWidth={3} color="#ffffff" /> : null}
            </span>
            <div>
              <div className="adm-journey-label">
                {step.label}
                <span className="adm-sr">{step.done ? ", zrobione" : ", jeszcze nie"}</span>
              </div>
              <div className="adm-journey-detail">{step.detail}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** "Historia Premium tego domu": when, what changed, who. */
export function HistoryTable({ entries }: { entries: HistoryEntry[] }) {
  return (
    <table className="adm-table adm-card-table">
      <thead>
        <tr>
          <th scope="col" style={{ width: "30%", paddingLeft: 0 }}>
            Kiedy
          </th>
          <th scope="col" style={{ width: "45%" }}>
            Zmiana
          </th>
          <th scope="col" style={{ width: "25%" }}>
            Kto
          </th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.key}>
            <td className="adm-secondary" style={{ paddingLeft: 0 }}>
              {entry.when}
            </td>
            <td>
              <div>{entry.what}</div>
              {entry.note ? <div className="adm-person-meta">{entry.note}</div> : null}
            </td>
            <td className="adm-secondary">
              {entry.whoId ? (
                <Link href={personHref(entry.whoId)} className="adm-name-link">
                  {entry.who}
                </Link>
              ) : (
                entry.who
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
