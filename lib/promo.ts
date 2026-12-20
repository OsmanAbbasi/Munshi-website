import "server-only";
// The live banner slides, read with the anonymous key through munshi_promo_live() (no table access).
// Cached for 60 seconds and refreshed at once when an admin saves (cache tag "promo"). A failed read shows no
// banners (the homepage simply has no banner row); it never shows example slides.
import { unstable_cache } from "next/cache";
import { FAMILIES } from "./taxonomy";
import { emptySlots, slidesFromRows, type PromoSlots } from "./promo-model";
import { mockPromoSlots } from "./promo-mock";

export const PROMO_TAG = "promo";

async function readLive(): Promise<unknown[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  const response = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/rpc/munshi_promo_live`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("promo_unavailable");
  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}

const cachedRows = unstable_cache(readLive, ["promo-live-v1"], { tags: [PROMO_TAG], revalidate: 60 });

const families = new Set(FAMILIES.map((f) => f.slug));

/**
 * The banner slides by slot. `mock` (development only, `?promo_mock=0-3` on the homepage) shows labelled example
 * slides for screenshots; it does nothing on the live site.
 */
export async function getPromoSlots(mock?: string): Promise<PromoSlots> {
  if (process.env.NODE_ENV === "development" && mock !== undefined) return mockPromoSlots(mock);
  try {
    return slidesFromRows(await cachedRows(), process.env.NEXT_PUBLIC_SUPABASE_URL, (slug) => families.has(slug));
  } catch {
    return emptySlots();
  }
}
