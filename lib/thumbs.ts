// Small product-card pictures.
// The Studio service stores a small WebP copy of each Munshi product photo at
// product-images/thumbs/<path>.webp (at most 640 px). Cards and lists show the copy instead of the full photo, which
// keeps pages light. A copy can be missing for a few minutes after an upload, so every caller falls
// back to the full photo when the copy fails to load. Photos from other stores are left as they are.
const PHOTO = /^(https:\/\/[a-z0-9-]+\.supabase\.(?:co|in)\/storage\/v1\/object\/public\/product-images\/)([A-Za-z0-9_-]+(?:\/[A-Za-z0-9_.-]+)+)$/;

/** The small copy's address for a Munshi product photo, or null (other addresses, or already a copy). */
export function thumbUrl(url: string | null | undefined): string | null {
  const match = PHOTO.exec(String(url || ""));
  if (!match || match[2].startsWith("thumbs/")) return null;
  return `${match[1]}thumbs/${match[2]}.webp`;
}

/** The addresses to try in order: the small copy first (when there is one), then the photo. */
export function photoChoices(url: string | null | undefined, small = true): string[] {
  if (!url) return [];
  const thumb = small ? thumbUrl(url) : null;
  return thumb ? [thumb, url] : [url];
}
