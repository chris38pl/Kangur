/**
 * My picture at Clerk. Without a network Clerk's library does not throw on a phone: it warns
 * in the console and resolves with an empty answer, as if all went well. Both functions throw
 * then, so the screen can say that nothing changed.
 */

type PhotoOwner = {
  hasImage: boolean;
  setProfileImage(params: {
    file: Blob | null;
  }): Promise<{ id?: string; publicUrl: string | null }>;
};

const noAnswer = () => new Error("Clerk did not answer");

export async function changePhoto(user: PhotoOwner, file: Blob): Promise<void> {
  const picture = await user.setProfileImage({ file });
  // Clerk's API description promises neither of the two, an empty answer has none of them.
  if (!picture.id && !picture.publicUrl) throw noAnswer();
}

/** Takes `clerk`, not `user`: with the answer Clerk puts a refreshed person in `clerk.user`. */
export async function removePhoto(clerk: { user?: PhotoOwner | null }): Promise<void> {
  await clerk.user?.setProfileImage({ file: null });
  if (clerk.user?.hasImage) throw noAnswer();
}
