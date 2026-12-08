"use client";

import { useActionState, useId, useState } from "react";

import { setAccountTagAction } from "@/app/admin/(panel)/actions";
import {
  ACCOUNT_TAG_CHOICE,
  ACCOUNT_TAGS,
  IDLE,
  readAccountTag,
  type AccountTagValue,
} from "@/lib/admin/premiumRules";

import { Icon } from "./icons";

/**
 * "Oznaczenie konta": Zwykłe, Moje, Test or Recenzja sklepu. A click saves; the panel's
 * numbers leave out every account that is not Zwykłe.
 */
export function AccountTagControl({
  personId,
  tag,
  changed,
}: {
  personId: string;
  tag: string;
  /** "Zmienione 8 XII, Ola K." or "". */
  changed: string;
}) {
  const [state, act, pending] = useActionState(setAccountTagAction, IDLE);
  const [picked, setPicked] = useState<AccountTagValue | null>(null);
  const labelId = useId();
  const current = readAccountTag(tag) ?? "regular";
  const shown = pending && picked ? picked : current;

  return (
    <form action={act} className="adm-tag-control">
      <input type="hidden" name="person" value={personId} />
      <span id={labelId} className="adm-field-label">
        Oznaczenie konta
      </span>
      <div className="adm-segmented" role="group" aria-labelledby={labelId}>
        {ACCOUNT_TAGS.map((option) => (
          <button
            key={option}
            type="submit"
            name="tag"
            value={option}
            aria-pressed={option === shown}
            // Not disabled while saving: a disabled button drops the keyboard focus.
            aria-disabled={pending || undefined}
            onClick={(event) => {
              if (pending) event.preventDefault();
              else setPicked(option);
            }}
          >
            {option === shown ? <Icon name="check" size={18} strokeWidth={2} /> : null}
            {ACCOUNT_TAG_CHOICE[option].label}
          </button>
        ))}
      </div>
      <p className="adm-field-help">
        {ACCOUNT_TAG_CHOICE[shown].help}
        {changed ? ` ${changed}` : ""}
      </p>
      <p className="adm-form-status" data-status={state.status} role="status">
        {state.status === "error" ? state.message : ""}
      </p>
    </form>
  );
}
