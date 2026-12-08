"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";

import { premiumAction } from "@/app/admin/(panel)/actions";
import {
  GRANT_TERM_LABEL,
  GRANT_TERMS,
  IDLE,
  NOTE_MAX_LENGTH,
  type GrantTerm,
  type PremiumPanel as PanelState,
} from "@/lib/admin/premiumRules";

import { Icon } from "./icons";

/**
 * "Ręczne Premium dla domu": the grant form, or what the household has now with "Odbierz
 * Premium" behind a confirmation. The server checks everything again (features/admin/premium.ts).
 */
export function PremiumPanel({
  householdId,
  householdName,
  panel,
  termEnds,
}: {
  householdId: string;
  householdName: string;
  panel: PanelState;
  /** "Premium do 8 I 2027." for each term, from the server's clock. */
  termEnds: Record<GrantTerm, string>;
}) {
  const [state, act, pending] = useActionState(premiumAction, IDLE);
  const [term, setTerm] = useState<GrantTerm>("bez");
  const [confirming, setConfirming] = useState(false);
  // A new answer from the server closes the confirmation.
  const [answered, setAnswered] = useState(state);
  if (answered !== state) {
    setAnswered(state);
    setConfirming(false);
  }
  const titleId = useId();
  const termId = useId();
  const noteId = useId();

  // Keyboard focus follows the confirmation, and lands on the answer when its button is gone.
  const revokeRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const focusNext = useRef<"cancel" | "revoke" | null>(null);
  useEffect(() => {
    const target = focusNext.current === "cancel" ? cancelRef : focusNext.current === "revoke" ? revokeRef : null;
    focusNext.current = null;
    target?.current?.focus();
  }, [confirming]);
  useEffect(() => {
    if (state === IDLE) return;
    const active = document.activeElement;
    if (!active || active === document.body) statusRef.current?.focus();
  }, [state]);

  // The last answer steps aside while a revoke waits for its confirmation.
  const shown = confirming ? "" : state.message;
  const message = (
    <p
      ref={statusRef}
      className="adm-form-status"
      data-status={shown ? state.status : undefined}
      role="status"
      tabIndex={-1}
    >
      {shown}
    </p>
  );

  const revoke =
    panel.kind === "manual" || panel.kind === "waiting" ? (
      confirming ? (
        <form action={act} className="adm-confirm">
          <input type="hidden" name="household" value={householdId} />
          <input type="hidden" name="intent" value="revoke" />
          <p>
            {panel.kind === "manual"
              ? `Odebrać Premium domowi ${householdName}? Domownicy stracą je po odświeżeniu aplikacji.`
              : "Odebrać ręczne Premium? Zakup ze sklepu zostaje, jak jest."}
          </p>
          <div className="adm-confirm-buttons">
            <button type="submit" className="adm-button" data-variant="danger" disabled={pending}>
              Odbierz
            </button>
            <button
              ref={cancelRef}
              type="button"
              className="adm-button"
              data-variant="text"
              disabled={pending}
              onClick={() => {
                focusNext.current = "revoke";
                setConfirming(false);
              }}
            >
              Anuluj
            </button>
          </div>
        </form>
      ) : (
        <button
          ref={revokeRef}
          type="button"
          className="adm-button"
          data-variant="danger-outline"
          disabled={pending}
          onClick={() => {
            focusNext.current = "cancel";
            setConfirming(true);
          }}
        >
          {panel.kind === "manual" ? "Odbierz Premium" : "Odbierz ręczne Premium"}
        </button>
      )
    ) : null;

  return (
    <section id="premium" aria-labelledby={titleId} className="adm-card adm-card-section">
      <div className="adm-card-section-head">
        <div>
          <h2 id={titleId}>Ręczne Premium dla domu</h2>
          <p className="adm-card-note">
            Dla znajomych, którzy dają dużo opinii. Dostaje je cały dom. W panelu liczy się osobno
            od płatnego.
          </p>
        </div>
      </div>

      {panel.kind === "manual" || panel.kind === "waiting" ? (
        <>
          <div className="adm-notice" data-tone={panel.kind === "manual" ? "ok" : "info"}>
            <Icon name={panel.kind === "manual" ? "checkCircle" : "info"} size={22} strokeWidth={2} />
            <div>
              <div className="adm-notice-title">{panel.title}</div>
              <div className="adm-notice-detail">{panel.detail}</div>
            </div>
          </div>
          {revoke}
          {message}
        </>
      ) : (
        <form action={act} className="adm-premium-form">
          <input type="hidden" name="household" value={householdId} />
          <input type="hidden" name="intent" value="grant" />
          {panel.text ? (
            <div className="adm-notice" data-tone="info">
              <Icon name="info" size={22} strokeWidth={2} />
              <div className="adm-notice-detail">{panel.text}</div>
            </div>
          ) : null}
          <fieldset className="adm-fieldset" disabled={panel.kind === "store" || pending}>
            <span id={termId} className="adm-field-label">
              Na jak długo
            </span>
            <div className="adm-segmented adm-segmented-fill" role="radiogroup" aria-labelledby={termId}>
              {GRANT_TERMS.map((option) => (
                <label key={option} data-checked={option === term}>
                  <input
                    type="radio"
                    name="term"
                    value={option}
                    checked={option === term}
                    onChange={() => setTerm(option)}
                    className="adm-sr"
                  />
                  {option === term ? <Icon name="check" size={18} strokeWidth={2} /> : null}
                  {GRANT_TERM_LABEL[option]}
                </label>
              ))}
            </div>
            <p className="adm-field-help">
              {termEnds[term]}
              {term === "bez"
                ? ""
                : " Z datą końca aplikacja pokaże domowi „Plan anulowany” i dni do końca."}
            </p>
            <div className="adm-field">
              <input
                id={noteId}
                name="note"
                type="text"
                maxLength={NOTE_MAX_LENGTH}
                placeholder=" "
                autoComplete="off"
              />
              <label htmlFor={noteId}>Notatka, widzisz ją tylko Ty</label>
            </div>
            <p className="adm-field-help">
              Dom ma jedną subskrypcję naraz. Gdy ma płatną albo próbną, przycisk jest wyłączony.
            </p>
            <button type="submit" className="adm-button adm-button-icon">
              <Icon name="star" size={18} strokeWidth={2} />
              {pending ? "Zapisuję…" : "Przyznaj Premium"}
            </button>
          </fieldset>
          {message}
        </form>
      )}
    </section>
  );
}
