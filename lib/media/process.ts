import "server-only";
// The server step of a banner, category or store-brand picture upload. The browser already resized the picture;
// this server still decodes it fully, checks its real type and minimum size, and re-encodes it to WebP at the
// exact target size (which also drops camera and location data). Only then does it reach the public bucket,
// through the one-time link the catalogue service chose. The service confirms the result by its content.
import sharp, { type Metadata } from "sharp";
import { readLimited } from "../seller/images";
import { photoProblem } from "../seller/photo-rules";
import { MEDIA_MAX_BYTES, MEDIA_QUALITY, tooSmall, type MediaSpec } from "./specs";

/**
 * A Studio frame must be see-through, with a clear middle where the product goes (the same rule as
 * Studio's own check for frames sent on WhatsApp: at least 15% see-through overall, 60% in the middle third).
 */
export async function frameProblem(picture: Buffer): Promise<string | null> {
  const { data, info } = await sharp(picture, { limitInputPixels: 16_000_000 }).rotate().ensureAlpha()
    .resize(200, 200, { fit: "fill" }).extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  let clear = 0; let centre = 0; let centreTotal = 0;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const see = data[y * info.width + x] < 32;
      if (see) clear += 1;
      if (x >= info.width / 3 && x < (info.width * 2) / 3 && y >= info.height / 3 && y < (info.height * 2) / 3) { centreTotal += 1; if (see) centre += 1; }
    }
  }
  if (clear / (info.width * info.height) < 0.15) return "frame_not_see_through";
  if (centre / Math.max(1, centreTotal) < 0.6) return "frame_centre_covered";
  return null;
}

export async function processMedia(sourceUrl: string, targetUrl: string, spec: MediaSpec, purpose: string | null = null): Promise<void> {
  const input = await readLimited(sourceUrl, MEDIA_MAX_BYTES);
  let metadata: Metadata;
  try {
    metadata = await sharp(input, { limitInputPixels: 16_000_000, failOn: "error" }).metadata();
  } catch {
    throw new Error("photo_unreadable");
  }
  const problem = photoProblem({ format: metadata.format, width: metadata.width, height: metadata.height, pages: metadata.pages });
  if (problem) throw new Error(problem);
  // EXIF orientation 5-8 swaps width and height once rotated.
  const turned = (metadata.orientation || 1) >= 5;
  const width = turned ? metadata.height! : metadata.width!;
  const height = turned ? metadata.width! : metadata.height!;
  if (tooSmall(width, height, spec)) throw new Error("photo_too_small");
  if (purpose === "studio_frame") {
    let problem: string | null;
    try { problem = await frameProblem(input); } catch { throw new Error("photo_unreadable"); }
    if (problem) throw new Error(problem);
  }
  let output: Buffer;
  try {
    const resize = spec.fit === "inside"
      ? { width: spec.width, height: spec.height, fit: "inside" as const, withoutEnlargement: true }
      : { width: spec.width, height: spec.height, fit: "cover" as const, position: "centre" };
    // WebP keeps see-through areas ("inside" pictures: Studio logos and frames).
    output = await sharp(input, { limitInputPixels: 16_000_000, failOn: "error" })
      .rotate()
      .resize(resize)
      .webp({ quality: Math.round(MEDIA_QUALITY * 100), alphaQuality: 100 })
      .toBuffer();
  } catch {
    throw new Error("photo_unreadable");
  }
  if (output.byteLength > MEDIA_MAX_BYTES) throw new Error("photo_too_large");
  const upload = await fetch(targetUrl, {
    method: "PUT",
    body: new Uint8Array(output),
    // 30 days in browsers and Supabase's CDN; a stored picture is never replaced.
    headers: { "Content-Type": "image/webp", "x-upsert": "false", "cache-control": "max-age=2592000" },
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  if (!upload.ok) throw new Error("storage_unavailable");
}
