import { MeSchema, type MeUser } from "@/features/auth/useMe";
import { apiFetch } from "@/lib/api/client";
import type { AppLocale } from "@/lib/i18n/locales";

/** Idempotent app-data purge. 204 no body. */
export async function deleteMeAccount(token: string): Promise<void> {
  await apiFetch<void>("/api/v1/me", {
    method: "DELETE",
    token,
  });
}

/**
 * Tells the server to read my profile picture from Clerk again, so the people in my spaces see
 * the new one at once, or my first letter when I removed it. A server before 1.0.11 answers 404.
 */
export async function syncMePhoto(token: string): Promise<void> {
  await apiFetch<unknown>("/api/v1/me/photo/sync", { method: "POST", token });
}

/** Persist app language to the user profile. */
export async function updateMeLocale(
  token: string,
  locale: AppLocale,
): Promise<MeUser> {
  const data = await apiFetch<unknown>("/api/v1/me", {
    method: "PATCH",
    token,
    body: { locale },
  });
  return MeSchema.parse(data);
}

/**
 * The name other people see. Null removes it. Kangur keeps it; nothing goes to Clerk.
 * The server refuses an address (details.reason "name_email") or more than 30 characters.
 */
export async function updateMeDisplayName(
  token: string,
  displayName: string | null,
): Promise<MeUser> {
  const data = await apiFetch<unknown>("/api/v1/me", {
    method: "PATCH",
    token,
    body: { displayName },
  });
  return MeSchema.parse(data);
}
