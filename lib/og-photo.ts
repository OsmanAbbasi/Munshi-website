import sharp from "sharp";
import { photoChoices } from "./thumbs";

/**
 * A public photo for a share card, as a small PNG data URL, or null. The card's renderer is given PNG (product photos
 * are WebP). Munshi photos are read from their small copy first (lib/thumbs.ts), so a crawler or link preview does not
 * download the full photo from Supabase. Only https photos, with a short time limit.
 */
export async function sharePhoto(url: string | undefined | null, width: number, height = width): Promise<string | null> {
  if (!url || !/^https:\/\//i.test(url)) return null;
  for (const choice of photoChoices(url)) {
    try {
      const response = await fetch(choice, { signal: AbortSignal.timeout(4000), redirect: "error" });
      if (!response.ok) { await response.body?.cancel(); continue; }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 8 * 1024 * 1024) return null;
      const png = await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize(width, height, { fit: "cover" }).png().toBuffer();
      return `data:image/png;base64,${png.toString("base64")}`;
    } catch {
      continue;
    }
  }
  return null;
}
