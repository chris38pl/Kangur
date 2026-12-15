import { withTimeout } from "@/lib/withTimeout";

/**
 * The profile picture the people in a space see on the member list. The picture itself lives
 * in Clerk, the app sends it there straight from the phone. Kangur keeps only its address
 * (User.photoUrl) and asks Clerk for it on two occasions, never on other requests:
 * - the person opens the app (GET /me): at most once per pause and after the answer went out,
 *   so nobody waits. Accounts and pictures from before this feature come in this way, with no
 *   script to run, and so does a picture changed in an app older than 1.0.11;
 * - the person changed or removed the picture in the app (POST /me/photo/sync), so others see
 *   it at once.
 * Pure: every outside call is passed in, so tests need neither a database nor Clerk.
 */

export type PhotoUser = { id: string; clerkId: string };

/** Clerk has an address for everyone, also for an avatar it drew itself: then hasImage is false. */
export type ClerkPicture = { hasImage: boolean; imageUrl: string | null };

export type ProfilePhotoDeps = {
  clerkPicture(clerkId: string): Promise<ClerkPicture>;
  /**
   * Saves the answer to a question asked at `askedAt`, unless a later question has already
   * saved its own: a slow old answer must not bring back the previous picture.
   */
  savePhoto(userId: string, photoUrl: string | null, askedAt: Date): Promise<void>;
  now(): number;
};

/** How often Clerk is asked again when the app opens. */
export const PHOTO_CHECK_PAUSE_MS = 6 * 60 * 60 * 1000;
export const PHOTO_TIMEOUT_MS = 5000;

/**
 * The address of a picture the person has: one they uploaded, or the one Clerk copied from
 * their Google account. Null when Clerk would show an avatar it drew.
 */
export function photoUrlOf(picture: ClerkPicture): string | null {
  if (!picture.hasImage || !picture.imageUrl) return null;
  return picture.imageUrl.startsWith("https://") && URL.canParse(picture.imageUrl)
    ? picture.imageUrl
    : null;
}

export function isPhotoCheckDue(photoCheckedAt: Date | null, now: number): boolean {
  return photoCheckedAt === null || now - photoCheckedAt.getTime() >= PHOTO_CHECK_PAUSE_MS;
}

/** Asks Clerk now and saves the answer. Throws, and changes nothing, when Clerk gives none. */
export async function syncProfilePhoto(
  user: PhotoUser,
  deps: ProfilePhotoDeps,
): Promise<string | null> {
  const askedAt = new Date(deps.now());
  const picture = await withTimeout(
    deps.clerkPicture(user.clerkId),
    PHOTO_TIMEOUT_MS,
    "Clerk did not answer in time",
  );
  const photoUrl = photoUrlOf(picture);
  await deps.savePhoto(user.id, photoUrl, askedAt);
  return photoUrl;
}

/** The same for work after the answer went out: a failure is logged, the next opening tries again. */
export async function refreshProfilePhoto(user: PhotoUser, deps: ProfilePhotoDeps): Promise<void> {
  try {
    await syncProfilePhoto(user, deps);
  } catch (error) {
    console.warn("[photos]", "ProfilePhotoUnavailable", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
