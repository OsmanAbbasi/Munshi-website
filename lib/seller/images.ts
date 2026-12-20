import "server-only";
// Website photo checks: the uploaded file is fully decoded on
// the server, must really be JPEG, PNG or WebP of at most 8 MiB and 16 megapixels, and is
// re-encoded to WebP (which also drops location and camera metadata) before it is
// stored in the public product-images bucket.
import sharp, { type Metadata } from "sharp";
import { PHOTO_LIMITS, photoProblem } from "./photo-rules";

/** Read a staged file, refusing anything over `maxBytes` (declared or actual). */
export async function readLimited(url: string, maxBytes: number = PHOTO_LIMITS.bytes): Promise<Buffer> {
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30_000) });
  if (!response.ok || !response.body) throw new Error("photo_unreadable");
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new Error("photo_too_large");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("photo_too_large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks, size);
}

/** Decode, check and re-encode one staged photo, then upload it with the one-time link. */
export async function processPhoto(sourceUrl: string, targetUrl: string, kind: "product" | "avatar" | "proof"): Promise<void> {
  const input = await readLimited(sourceUrl);
  let metadata: Metadata;
  try {
    metadata = await sharp(input, { limitInputPixels: PHOTO_LIMITS.pixels, failOn: "error" }).metadata();
  } catch {
    throw new Error("photo_unreadable");
  }
  const problem = photoProblem({ format: metadata.format, width: metadata.width, height: metadata.height, pages: metadata.pages });
  if (problem) throw new Error(problem);
  let output: Buffer;
  try {
    // Payment proofs keep more detail so the amounts and references stay readable.
    const size = kind === "avatar" ? PHOTO_LIMITS.avatarSide : kind === "proof" ? 2000 : PHOTO_LIMITS.productSide;
    output = await sharp(input, { limitInputPixels: PHOTO_LIMITS.pixels, failOn: "error" })
      .rotate()
      .resize({ width: size, height: size, fit: kind === "avatar" ? "cover" : "inside", withoutEnlargement: kind !== "avatar" })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new Error("photo_unreadable");
  }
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
