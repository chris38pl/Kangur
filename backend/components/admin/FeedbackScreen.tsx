import Link from "@/components/admin/PanelLink";

import { RefreshStamp } from "@/components/admin/RefreshStamp";
import { ChipRow, Pager, TaggedSwitch, type ChipLink } from "@/components/admin/TableParts";
import { householdHref, personHref } from "@/lib/admin/cardRules";
import {
  FEEDBACK_KIND_LABEL,
  FEEDBACK_KINDS,
  FEEDBACK_SCOPE_LABEL,
  FEEDBACK_SCOPES,
  feedbackHref,
  type FeedbackQuery,
  type FeedbackView,
} from "@/lib/admin/feedbackRules";
import type { Page } from "@/lib/admin/listParams";
import { stateTime } from "@/lib/admin/overviewRules";

import { FeedbackStatusForm } from "./FeedbackStatusForm";
import { Icon } from "./icons";

const SCOPE_NOTE = {
  hide: "Bez kont testowych i Twoich.",
  show: "Konta testowe i Twoje mają etykietę.",
  only: "Tylko konta testowe i Twoje.",
} as const;

/** Filled for the status, outlined for the kind, so the two never look alike. */
const STATUS_TONE: Record<FeedbackView["status"], string> = {
  NEW: "new",
  TRIAGED: "neutral",
  IN_PROGRESS: "warn",
  DONE: "ok",
  RELEASED: "ok",
};

const EMPTY: Record<FeedbackQuery["scope"], string> = {
  otwarte: "Nie ma otwartych zgłoszeń.",
  nowe: "Nie ma nowych zgłoszeń.",
  zamkniete: "Nie ma zamkniętych zgłoszeń.",
  wszystkie: "Nikt jeszcze nic nie zgłosił.",
};

/** One feedback: what the person wrote, who, from which phone, and the status form. */
function FeedbackItem({ item }: { item: FeedbackView }) {
  const titleId = `adm-feedback-${item.id}`;
  return (
    <article aria-labelledby={titleId} className="adm-card adm-feedback">
      <div className="adm-feedback-top">
        <span className="adm-badge adm-badge-outline" data-tone={item.type === "BUG" ? "danger" : "primary"}>
          {item.typeLabel}
        </span>
        <span className="adm-badge" data-tone={STATUS_TONE[item.status]}>
          {item.statusLabel}
        </span>
        <span className="adm-when">{item.when}</span>
      </div>
      <h2 id={titleId}>{item.title}</h2>
      {item.description ? <p className="adm-feedback-text">{item.description}</p> : null}
      <ul className="adm-feedback-meta" aria-label="Skąd">
        <li className="adm-person-cell">
          <span className="adm-avatar" data-tone={item.tone} aria-hidden="true">
            {item.initials}
          </span>
          <Link href={personHref(item.whoId)} className="adm-name-link">
            {item.who}
          </Link>
          {item.tag ? <span className="adm-tag">{item.tag}</span> : null}
        </li>
        {item.household ? (
          <li>
            <Icon name="home" size={18} />
            <Link href={householdHref(item.household.id)} className="adm-name-link">
              {item.household.name}
            </Link>
          </li>
        ) : null}
        {item.device ? (
          <li>
            <Icon name="phone" size={18} />
            {item.device}
          </li>
        ) : null}
        {item.language ? (
          <li>
            <Icon name="language" size={18} />
            {item.language}
          </li>
        ) : null}
        {item.attachmentUrl ? (
          <li>
            <Icon name="link" size={18} />
            <a href={item.attachmentUrl} target="_blank" rel="noopener noreferrer">
              Zrzut ekranu
            </a>
          </li>
        ) : null}
      </ul>
      <FeedbackStatusForm feedbackId={item.id} status={item.status} note={item.adminNote} />
    </article>
  );
}

/** "Zgłoszenia": bugs and ideas from the app, with their status and the admins' note. */
export function FeedbackScreen({
  query,
  page,
  scopeCounts,
  now,
}: {
  query: FeedbackQuery;
  page: Page<FeedbackView>;
  /** How many each status chip would show, with the kind and accounts as they are. */
  scopeCounts: Record<FeedbackQuery["scope"], number>;
  /** When the page read the database: "Stan na …". */
  now: Date;
}) {
  const scopeChips: ChipLink[] = FEEDBACK_SCOPES.map((scope) => ({
    label: FEEDBACK_SCOPE_LABEL[scope],
    href: feedbackHref(query, { scope }),
    on: query.scope === scope,
    count: scopeCounts[scope],
  }));
  const kindChips: ChipLink[] = [
    { label: "Błędy i pomysły", href: feedbackHref(query, { kind: null }), on: query.kind === null },
    ...FEEDBACK_KINDS.map((kind) => ({
      label: FEEDBACK_KIND_LABEL[kind],
      href: feedbackHref(query, { kind }),
      on: query.kind === kind,
    })),
  ];

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Zgłoszenia</h1>
          <p>
            Błędy i pomysły wysłane z aplikacji, najnowsze na górze. Stan i notatkę widzą tylko
            administratorzy.
          </p>
          <RefreshStamp label={stateTime(now)} at={now.getTime()} />
        </div>
        <TaggedSwitch value={query.tagged} hrefFor={(tagged) => feedbackHref(query, { tagged })} />
      </div>

      <div className="adm-toolbar adm-toolbar-groups">
        <ChipRow label="Stan zgłoszeń" chips={scopeChips} />
        <ChipRow label="Rodzaj zgłoszeń" chips={kindChips} />
      </div>

      <p className="adm-side-note adm-secondary">{SCOPE_NOTE[query.tagged]}</p>

      {page.rows.length === 0 ? (
        <section className="adm-card adm-card-section" aria-label="Zgłoszenia">
          <p className="adm-muted">{EMPTY[query.scope]}</p>
        </section>
      ) : (
        <div className="adm-feedback-list">
          {page.rows.map((item) => (
            <FeedbackItem key={item.id} item={item} />
          ))}
        </div>
      )}

      <Pager page={page} hrefFor={(next) => feedbackHref(query, { page: next })} />
    </>
  );
}
