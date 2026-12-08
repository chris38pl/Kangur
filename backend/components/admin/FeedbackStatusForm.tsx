"use client";

import { useActionState, useId } from "react";

import { feedbackAction } from "@/app/admin/(panel)/actions";
import {
  ADMIN_NOTE_MAX_LENGTH,
  FEEDBACK_STATUS_LABEL,
  FEEDBACK_STATUSES,
  type FeedbackStatusId,
} from "@/lib/admin/feedbackRules";
import { IDLE } from "@/lib/admin/premiumRules";

/**
 * The status and the note of one feedback, like the app's admin screen. Only these two change;
 * what the person wrote never does. The server checks everything again.
 */
export function FeedbackStatusForm({
  feedbackId,
  status,
  note,
}: {
  feedbackId: string;
  status: FeedbackStatusId;
  note: string;
}) {
  const [state, act, pending] = useActionState(feedbackAction, IDLE);
  const statusId = useId();
  const noteId = useId();

  return (
    <div className="adm-feedback-edit">
      {/*
        A new form when the saved values change: React resets a form after its action, and a
        select would go back to the status it had when the page opened.
      */}
      <form key={`${status}\n${note}`} action={act} className="adm-feedback-form">
        <input type="hidden" name="feedback" value={feedbackId} />
        <div className="adm-field">
          <select id={statusId} name="status" defaultValue={status}>
            {FEEDBACK_STATUSES.map((option) => (
              <option key={option} value={option}>
                {FEEDBACK_STATUS_LABEL[option]}
              </option>
            ))}
          </select>
          <label htmlFor={statusId}>Stan</label>
        </div>
        <div className="adm-field">
          <textarea
            id={noteId}
            name="note"
            defaultValue={note}
            maxLength={ADMIN_NOTE_MAX_LENGTH}
            rows={1}
            placeholder=" "
          />
          <label htmlFor={noteId}>Notatka</label>
        </div>
        <button type="submit" className="adm-button" disabled={pending}>
          {pending ? "Zapisuję…" : "Zapisz"}
        </button>
      </form>
      <p
        className="adm-form-status"
        data-status={state.status === "idle" ? undefined : state.status}
        role="status"
      >
        {state.message}
      </p>
    </div>
  );
}
