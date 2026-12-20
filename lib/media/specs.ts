// Picture sizes for banners, category pictures and store logos and covers. The catalogue
// service keeps the same table (catalog-service/src/media.js, MEDIA_PURPOSES) and sends it back with each
// upload; a backend test checks that the two match. Pure: used by the browser and the server.

export const MEDIA_MAX_BYTES = 2 * 1024 * 1024;
export const MEDIA_QUALITY = 0.82;

export type MediaPurpose = "promo_main" | "promo_mobile" | "promo_side" | "category_art" | "store_logo" | "store_cover" | "partner_logo"
  | "studio_logo" | "studio_frame" | "studio_background";
/**
 * fit "inside": the picture keeps its shape and see-through
 * areas and is only made smaller; its longer side must reach the minimum. Otherwise it is cropped to fill the size.
 */
export type MediaSpec = { width: number; height: number; minWidth: number; minHeight: number; fit?: "inside" };

export const MEDIA_SPECS: Record<MediaPurpose, MediaSpec> = {
  promo_main: { width: 1600, height: 800, minWidth: 1200, minHeight: 600 },
  promo_mobile: { width: 1080, height: 1080, minWidth: 720, minHeight: 720 },
  promo_side: { width: 800, height: 380, minWidth: 600, minHeight: 285 },
  category_art: { width: 600, height: 600, minWidth: 400, minHeight: 400 },
  store_logo: { width: 512, height: 512, minWidth: 256, minHeight: 256 },
  store_cover: { width: 1600, height: 400, minWidth: 1200, minHeight: 300 },
  partner_logo: { width: 512, height: 512, minWidth: 256, minHeight: 256 },
  studio_logo: { width: 1024, height: 1024, minWidth: 128, minHeight: 128, fit: "inside" },
  studio_frame: { width: 1600, height: 1600, minWidth: 540, minHeight: 540, fit: "inside" },
  studio_background: { width: 1600, height: 1600, minWidth: 540, minHeight: 540, fit: "inside" },
};

export const isMediaPurpose = (value: unknown): value is MediaPurpose => typeof value === "string" && Object.hasOwn(MEDIA_SPECS, value);

/** The service's spec (snake_case) as the website's, or null when it is not a sane size. */
export function specFromService(value: unknown): MediaSpec | null {
  const v = value as Record<string, unknown> | null;
  const n = (key: string) => (typeof v?.[key] === "number" && Number.isInteger(v[key]) && (v[key] as number) > 0 && (v[key] as number) <= 4000 ? (v[key] as number) : 0);
  const spec: MediaSpec = { width: n("width"), height: n("height"), minWidth: n("min_width"), minHeight: n("min_height"), ...(v?.fit === "inside" ? { fit: "inside" as const } : {}) };
  return spec.width && spec.height && spec.minWidth && spec.minHeight && spec.minWidth <= spec.width && spec.minHeight <= spec.height ? spec : null;
}

/** Too small for its slot: the picture would look blurred when stretched. */
export function tooSmall(width: number, height: number, spec: MediaSpec): boolean {
  if (spec.fit === "inside") return Math.max(width, height) < Math.max(spec.minWidth, spec.minHeight);
  return !(width >= spec.minWidth && height >= spec.minHeight);
}

/** The size a picture is made for an "inside" spec: never larger than it was, never larger than the spec. */
export function insideSize(source: { width: number; height: number }, spec: MediaSpec) {
  const scale = Math.min(1, spec.width / source.width, spec.height / source.height);
  return { width: Math.max(1, Math.round(source.width * scale)), height: Math.max(1, Math.round(source.height * scale)) };
}

/**
 * The centred crop that fills `target` from a `source` picture (object-fit: cover), in source pixels:
 * the same crop the server makes, so the browser preview matches the stored picture.
 */
export function coverCrop(source: { width: number; height: number }, target: { width: number; height: number }) {
  const scale = Math.max(target.width / source.width, target.height / source.height);
  const width = Math.min(source.width, Math.round(target.width / scale));
  const height = Math.min(source.height, Math.round(target.height / scale));
  return { x: Math.floor((source.width - width) / 2), y: Math.floor((source.height - height) / 2), width, height };
}

/** "1600 × 800" and the minimum, for upload boxes. */
export function sizeHint(spec: MediaSpec): string {
  if (spec.fit === "inside") return `Up to ${spec.width} × ${spec.height} px; at least ${Math.max(spec.minWidth, spec.minHeight)} px on the longer side. PNG keeps see-through areas.`;
  return `Recommended ${spec.width} × ${spec.height} px (at least ${spec.minWidth} × ${spec.minHeight}).`;
}

export const MEDIA_ERRORS: Record<string, string> = {
  photo_too_small: "This picture is too small for this space. Use a larger one (see the recommended size).",
  photo_too_large: "This picture is too large. Pictures can be up to 2 MB after resizing; try a simpler one.",
  invalid_photo_type: "Use a JPEG, PNG or WebP picture.",
  photo_unreadable: "This picture could not be read. Please try another one.",
  not_your_store: "You can only change your own store's pictures.",
  not_found: "You can't upload pictures here.",
  upload_failed: "The upload did not finish. Please try again.",
  frame_not_see_through: "A frame needs see-through areas (a PNG with a transparent middle).",
  frame_centre_covered: "This frame covers the middle of the picture, where the product goes. Use one with a clear middle.",
};
