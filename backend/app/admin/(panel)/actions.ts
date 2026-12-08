"use server";

import { revalidatePath } from "next/cache";

import { requireAdminAction } from "@/features/admin/auth";
import { updateFeedbackStatus } from "@/features/admin/feedback";
import { grantManualPremium, revokeManualPremium, setAccountTag } from "@/features/admin/premium";
import { getPresence, type Presence } from "@/features/admin/presence";
import { cleanAdminNote, FEEDBACK_MESSAGE, readFeedbackStatus } from "@/lib/admin/feedbackRules";
import { readId } from "@/lib/admin/listParams";
import {
  cleanNote,
  PREMIUM_MESSAGE,
  readAccountTag,
  readGrantTerm,
  TAG_MESSAGE,
  type ActionState,
} from "@/lib/admin/premiumRules";

/** "Teraz w aplikacji" every 30 seconds. A server action: anyone can call it, so it checks. */
export async function refreshPresence(includeTagged: boolean): Promise<Presence> {
  await requireAdminAction();
  return getPresence(new Date(), includeTagged === true);
}

/** A text field of the form; anything else counts as missing. */
function field(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === "string" ? value : undefined;
}

/** After a change every panel page reads the database again. */
function refreshPanel(state: ActionState): ActionState {
  if (state.status === "ok") revalidatePath("/admin", "layout");
  return state;
}

/**
 * "Przyznaj Premium" (`intent=grant`) and "Odbierz Premium" (`intent=revoke`, after the
 * confirmation) on a household or person card. One action, so the card shows one message.
 */
export async function premiumAction(_previous: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdminAction();
  const householdId = readId(field(form, "household"));
  if (!householdId) return { status: "error", message: PREMIUM_MESSAGE.missing };

  if (field(form, "intent") === "revoke") {
    return refreshPanel(await revokeManualPremium(admin, householdId, new Date()));
  }
  const term = readGrantTerm(field(form, "term"));
  if (!term) return { status: "error", message: PREMIUM_MESSAGE.badTerm };
  const note = cleanNote(field(form, "note"));
  return refreshPanel(await grantManualPremium(admin, householdId, term, note, new Date()));
}

/** "Oznaczenie konta" on a person card. */
export async function setAccountTagAction(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireAdminAction();
  const userId = readId(field(form, "person"));
  if (!userId) return { status: "error", message: TAG_MESSAGE.missing };
  const tag = readAccountTag(field(form, "tag"));
  if (!tag) return { status: "error", message: TAG_MESSAGE.badTag };
  return refreshPanel(await setAccountTag(admin, userId, tag, new Date()));
}

/** The status and note of one feedback on "Zgłoszenia". The person's text never changes. */
export async function feedbackAction(_previous: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdminAction();
  const feedbackId = readId(field(form, "feedback"));
  if (!feedbackId) return { status: "error", message: FEEDBACK_MESSAGE.missing };
  const status = readFeedbackStatus(field(form, "status"));
  if (!status) return { status: "error", message: FEEDBACK_MESSAGE.badStatus };
  return refreshPanel(
    await updateFeedbackStatus(admin, feedbackId, status, cleanAdminNote(field(form, "note"))),
  );
}
