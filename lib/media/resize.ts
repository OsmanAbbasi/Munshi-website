// The browser step of a picture upload. The picture is cropped to the slot's shape (centred),
// resized to the target size and converted to WebP at quality 0.82 before upload, so uploads stay small. A
// picture smaller than the minimum is refused here with a clear message; the website's server checks the same
// again after decoding (lib/media/process.ts), so this step can't be skipped to store a smaller one.
import { MEDIA_MAX_BYTES, MEDIA_QUALITY, coverCrop, insideSize, tooSmall, type MediaSpec } from "./specs";

export type Prepared = { ok: true; blob: Blob; type: string } | { ok: false; error: string };

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

export async function prepareImage(file: File, spec: MediaSpec): Promise<Prepared> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return { ok: false, error: "invalid_photo_type" };
  if (file.size > 25 * 1024 * 1024) return { ok: false, error: "photo_too_large" };
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return { ok: false, error: "photo_unreadable" };
  }
  try {
    if (tooSmall(bitmap.width, bitmap.height, spec)) return { ok: false, error: "photo_too_small" };
    // "inside" pictures (Studio logos, frames, backgrounds) keep their shape and see-through areas.
    const inside = spec.fit === "inside";
    const size = inside ? insideSize(bitmap, spec) : { width: spec.width, height: spec.height };
    const crop = inside ? { x: 0, y: 0, width: bitmap.width, height: bitmap.height } : coverCrop(bitmap, spec);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) return { ok: false, error: "photo_unreadable" };
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, crop.x, crop.y, crop.width, crop.height, 0, 0, size.width, size.height);
    // Browsers that can't write WebP (older Safari) return PNG for it; JPEG is then the smaller choice (PNG for
    // "inside" pictures, which may be see-through).
    let blob = await toBlob(canvas, "image/webp", MEDIA_QUALITY);
    if (!blob || blob.type !== "image/webp") blob = inside ? await toBlob(canvas, "image/png", 1) : await toBlob(canvas, "image/jpeg", 0.85);
    if (blob && blob.size > MEDIA_MAX_BYTES) blob = await toBlob(canvas, blob.type, 0.7);
    if (!blob) return { ok: false, error: "photo_unreadable" };
    if (blob.size > MEDIA_MAX_BYTES) return { ok: false, error: "photo_too_large" };
    return { ok: true, blob, type: blob.type };
  } finally {
    bitmap.close();
  }
}

/**
 * PUT the prepared picture to the one-time staging link, reporting progress (0-100). Supabase's client library
 * has no progress events, so this uses XMLHttpRequest with the same request it would send.
 */
export function uploadWithProgress(url: string, anonKey: string, blob: Blob, onProgress: (percent: number) => void): Promise<boolean> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("apikey", anonKey);
    request.setRequestHeader("Authorization", `Bearer ${anonKey}`);
    request.setRequestHeader("Content-Type", blob.type);
    request.setRequestHeader("x-upsert", "false");
    request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)); };
    request.onload = () => resolve(request.status >= 200 && request.status < 300);
    request.onerror = () => resolve(false);
    request.ontimeout = () => resolve(false);
    request.timeout = 60_000;
    request.send(blob);
  });
}
