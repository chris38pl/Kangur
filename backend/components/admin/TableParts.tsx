/**
 * Pieces of the panel's tables. Server components: every control is a link or a GET form,
 * so the address always holds the table's state and works without JavaScript.
 */

import Link from "@/components/admin/PanelLink";
import { Fragment, type ReactNode } from "react";

import { TAGGED_FILTERS, TAGGED_LABEL, type Page, type TaggedFilter } from "@/lib/admin/listParams";
import { PERIODS, type PeriodId } from "@/lib/admin/overviewRules";
import type { PlanKind } from "@/lib/admin/planRules";

import { Icon } from "./icons";

/** Ordinary accounts, all of them, or only test and own ones. */
export function TaggedSwitch({
  value,
  hrefFor,
}: {
  value: TaggedFilter;
  hrefFor: (filter: TaggedFilter) => string;
}) {
  return (
    <nav aria-label="Które konta" className="adm-segmented">
      {TAGGED_FILTERS.map((filter) => (
        <Link
          key={filter}
          href={hrefFor(filter)}
          aria-current={filter === value ? "true" : undefined}
          scroll={false}
        >
          {filter === value ? <Icon name="check" size={18} strokeWidth={2} /> : null}
          {TAGGED_LABEL[filter]}
        </Link>
      ))}
    </nav>
  );
}

export type ChipLink = {
  label: string;
  href: string;
  on: boolean;
  /** Rows the chip would show; left out when it says nothing. */
  count?: number;
};

/** Filter chips. A chip that is on links to the table without it. */
export function ChipRow({ label, chips }: { label: string; chips: ChipLink[] }) {
  if (chips.length === 0) return null;
  return (
    <div role="group" aria-label={label} className="adm-chip-group">
      {chips.map((chip) => (
        <Link
          key={chip.label}
          href={chip.href}
          className="adm-chip"
          aria-current={chip.on ? "true" : undefined}
          scroll={false}
        >
          {chip.on ? <Icon name="check" size={18} strokeWidth={2} /> : null}
          {chip.label}
          {chip.count !== undefined ? <span className="adm-chip-count">{chip.count}</span> : null}
        </Link>
      ))}
    </div>
  );
}

/** Search inside one table. Filters and order stay; the page starts again at 1. */
export function TableSearch({
  action,
  query,
  keep,
  placeholder,
  clearHref,
}: {
  action: string;
  query: string;
  keep: Record<string, string | null>;
  placeholder: string;
  clearHref: string;
}) {
  return (
    <form role="search" action={action} method="get" className="adm-table-search">
      <Icon name="search" size={20} />
      <input
        key={query}
        type="search"
        name="q"
        defaultValue={query}
        aria-label={placeholder}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={100}
      />
      {Object.entries(keep).map(([name, value]) =>
        value ? <input key={name} type="hidden" name={name} value={value} /> : null,
      )}
      {query ? (
        <Link href={clearHref} className="adm-icon-button" aria-label="Wyczyść szukanie" scroll={false}>
          <Icon name="close" size={20} />
        </Link>
      ) : null}
    </form>
  );
}

/** A column header that sorts the table by itself; the arrow shows the order in use. */
export function SortHeader({
  label,
  href,
  active,
  ascending = false,
  numeric = false,
  width,
  first = false,
  className,
}: {
  label: string;
  href?: string;
  active?: boolean;
  /** Names sort A to Z; everything else sorts the most first. */
  ascending?: boolean;
  numeric?: boolean;
  width: string;
  first?: boolean;
  /** Where the column goes on a phone: `adm-fold-main`, `adm-fold-end` or `adm-wide-only`. */
  className?: string;
}) {
  const sort = active ? (ascending ? "ascending" : "descending") : undefined;
  return (
    <th
      scope="col"
      aria-sort={sort}
      className={[numeric ? "num" : "", className ?? ""].filter(Boolean).join(" ") || undefined}
      style={{ width, paddingLeft: first ? 0 : undefined }}
    >
      {href ? (
        <Link href={href} className="adm-sort" data-active={active ? "true" : undefined} scroll={false}>
          {label}
          {active ? (
            <Icon name={ascending ? "arrowUp" : "arrowDown"} size={16} strokeWidth={2} />
          ) : null}
        </Link>
      ) : (
        label
      )}
    </th>
  );
}

/** "51 do 100 z 120" with the pages before and after. */
export function Pager({
  page,
  hrefFor,
}: {
  page: Page<unknown>;
  hrefFor: (page: number) => string;
}) {
  if (page.pages <= 1) return null;
  return (
    <nav aria-label="Strony tabeli" className="adm-pager">
      <span>
        {page.first} do {page.last} z {page.total}
      </span>
      {page.page > 1 ? (
        <Link href={hrefFor(page.page - 1)} className="adm-icon-button" aria-label="Poprzednia strona">
          <Icon name="chevronLeft" size={22} />
        </Link>
      ) : (
        <span className="adm-icon-button" aria-hidden="true" data-disabled="true">
          <Icon name="chevronLeft" size={22} />
        </span>
      )}
      {page.page < page.pages ? (
        <Link href={hrefFor(page.page + 1)} className="adm-icon-button" aria-label="Następna strona">
          <Icon name="chevronRight" size={22} />
        </Link>
      ) : (
        <span className="adm-icon-button" aria-hidden="true" data-disabled="true">
          <Icon name="chevronRight" size={22} />
        </span>
      )}
    </nav>
  );
}

/**
 * On a phone a table keeps its main column and one short column at the end (`adm-fold`).
 * What the hidden columns say moves into this line under the name, the parts split by a dot.
 * Wide screens never show it.
 */
export function FoldLine({ parts }: { parts: ReactNode[] }) {
  const shown = parts.filter(
    (part) => part !== null && part !== undefined && part !== false && part !== "",
  );
  if (shown.length === 0) return null;
  return (
    <span className="adm-fold-line">
      {shown.map((part, index) => (
        <Fragment key={index}>
          {index > 0 ? <span className="adm-sr">, </span> : null}
          <span className="adm-fold-part">{part}</span>
        </Fragment>
      ))}
    </span>
  );
}

/** Avatar, name with its label, and a second line. The name links to the card. */
export function PersonCell({
  name,
  meta,
  initials,
  tone,
  tag,
  href,
  fold,
}: {
  name: string;
  meta?: string;
  initials: string;
  tone: 0 | 1 | 2 | 3;
  tag: string | null;
  href?: string;
  /** The facts of the columns a phone hides, for `FoldLine`. */
  fold?: ReactNode[];
}) {
  return (
    <div className="adm-person-cell">
      <span className="adm-avatar" data-tone={tone} aria-hidden="true">
        {initials}
      </span>
      <span className="adm-person">
        <span className="adm-person-name">
          {href ? (
            <Link href={href} className="adm-ellipsis adm-name-link">
              {name}
            </Link>
          ) : (
            <span className="adm-ellipsis">{name}</span>
          )}
          {tag ? <span className="adm-tag">{tag}</span> : null}
        </span>
        {meta ? <span className="adm-person-meta adm-ellipsis">{meta}</span> : null}
        {fold ? <FoldLine parts={fold} /> : null}
      </span>
    </div>
  );
}

/** "Okres próbny" in its colour, with "do 29 XII" under it. */
export function PlanBadge({ plan, label, end }: { plan: PlanKind; label: string; end?: string }) {
  return (
    <span className="adm-plan-cell">
      <span className="adm-plan" data-plan={plan}>
        {label}
      </span>
      {end ? <span className="adm-plan-end">{end}</span> : null}
    </span>
  );
}

/** A card with a title, a line under it and a link at the top right. */
export function TableCard({
  id,
  title,
  note,
  action,
  children,
  footer,
}: {
  id: string;
  title: string;
  note?: string;
  action?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="adm-card adm-table-card">
      <div className="adm-table-card-head">
        <div>
          <h2 id={id}>{title}</h2>
          {note ? <p className="adm-card-note">{note}</p> : null}
        </div>
        {action}
      </div>
      {children}
      {footer ? <div className="adm-table-card-foot">{footer}</div> : null}
    </section>
  );
}

/** "Wczoraj, 7 dni, 28 dni": links, so the address keeps the period. */
export function PeriodLinks({
  current,
  labels,
  hrefFor,
}: {
  current: PeriodId;
  labels: Record<PeriodId, string>;
  hrefFor: (period: PeriodId) => string;
}) {
  return (
    <nav aria-label="Okres" className="adm-segmented">
      {PERIODS.map((period) => (
        <Link
          key={period}
          href={hrefFor(period)}
          aria-current={period === current ? "true" : undefined}
          scroll={false}
        >
          {period === current ? <Icon name="check" size={18} strokeWidth={2} /> : null}
          {labels[period]}
        </Link>
      ))}
    </nav>
  );
}

/** "Cała aktywność →". */
export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="adm-more-link">
      {children}
      <Icon name="arrowRight" size={18} strokeWidth={2} />
    </Link>
  );
}
