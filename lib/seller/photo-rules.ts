// Photo rules for the seller dashboard, the same limits as the WhatsApp bot (rule 4).
// Pure: used by the browser (early checks) and the server (after decoding).

export const PHOTO_LIMITS = {
  bytes: 8 * 1024 * 1024,
  pixels: 16_000_000,
  types: ["image/jpeg", "image/png", "image/webp"] as readonly string[],
  productSide: 1600,
  avatarSide: 512,
  maxProductPhotos: 10,
  // Payment proofs and review photos: one JPEG, PNG or WebP image of up to 5 MB each;
  // up to 4 photos per product review and 3 evidence screenshots per report.
  smallBytes: 5 * 1024 * 1024,
  maxReviewPhotos: 4,
  maxEvidence: 3,
};

/** Before upload: the declared type and size. */
export function fileProblem(file: { type: string; size: number }, maxBytes: number = PHOTO_LIMITS.bytes): string | null {
  if (!PHOTO_LIMITS.types.includes(file.type)) return "invalid_photo_type";
  if (!file.size || file.size > maxBytes) return "photo_too_large";
  return null;
}

/** After decoding: the real format and size, whatever the file claimed to be. */
export function photoProblem(meta: { format?: string; width?: number; height?: number; pages?: number }): string | null {
  if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) return "invalid_photo_type";
  if (!meta.width || !meta.height) return "photo_unreadable";
  if (meta.width * meta.height > PHOTO_LIMITS.pixels) return "photo_too_big_pixels";
  if ((meta.pages || 1) > 1) return "invalid_photo_type";
  return null;
}
