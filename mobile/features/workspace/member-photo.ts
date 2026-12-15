/** Where Clerk serves profile pictures. It makes a smaller copy when the address asks for one. */
const CLERK_IMAGES = "https://img.clerk.com/";

/**
 * The address of a picture for a circle of `size` points on this screen: a copy of a few kB
 * cut to a square, not the full picture. One from another address is shown as it is. Null
 * when there is no picture to show.
 */
export function memberPhotoUri(
  photoUrl: string | null,
  size: number,
  pixelRatio: number,
): string | null {
  if (!photoUrl?.startsWith("https://")) return null;
  if (!photoUrl.startsWith(CLERK_IMAGES)) return photoUrl;
  const pixels = Math.ceil(size * pixelRatio);
  const join = photoUrl.includes("?") ? "&" : "?";
  return `${photoUrl}${join}width=${pixels}&height=${pixels}&fit=crop`;
}
