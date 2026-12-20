// (browser only): a photo chosen for a Studio batch is turned upright, made at most 2048 px on its longer
// side and saved as JPEG before upload (Studio needs no more, and this drops the photo's EXIF data, including any
// location). The catalogue service still checks the type and size, and Studio decodes and checks the picture again.
import { UPLOAD_MAX_BYTES, UPLOAD_SIDE } from "./model";

export type StudioPhoto = { ok: true; blob: Blob; preview: string } | { ok: false; error: string };

const toBlob = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

export async function prepareStudioPhoto(file: File): Promise<StudioPhoto> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return { ok: false, error: "invalid_photo_type" };
  if (file.size > 25 * 1024 * 1024) return { ok: false, error: "photo_too_large" };
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { return { ok: false, error: "photo_unreadable" }; }
  try {
    if (Math.min(bitmap.width, bitmap.height) < 200) return { ok: false, error: "photo_too_small" };
    const scale = Math.min(1, UPLOAD_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return { ok: false, error: "photo_unreadable" };
    // See-through PNGs get a white background (JPEG has none); Studio removes backgrounds itself when asked.
    context.fillStyle = "#ffffff"; context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let blob = await toBlob(canvas, 0.88);
    if (blob && blob.size > UPLOAD_MAX_BYTES) blob = await toBlob(canvas, 0.7);
    if (!blob || blob.size > UPLOAD_MAX_BYTES) return { ok: false, error: blob ? "photo_too_large" : "photo_unreadable" };
    return { ok: true, blob, preview: URL.createObjectURL(blob) };
  } finally {
    bitmap.close();
  }
}
