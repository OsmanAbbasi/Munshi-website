import "server-only";
// Category pictures, read with the anonymous key (picture and tint columns only). Cached for 60
// seconds and refreshed at once when an admin saves (cache tag "category-art"). A failed read shows today's icons.
import { unstable_cache } from "next/cache";
import { FAMILIES } from "./taxonomy";
import { artFromRows, type FamilyArt } from "./category-art-model";

export const CATEGORY_ART_TAG = "category-art";
const known = new Set(FAMILIES.map((f) => f.slug));

async function readRows(): Promise<unknown[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  const response = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/category_art?select=family_slug,image_url,tint&limit=200`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("category_art_unavailable");
  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}

const cachedRows = unstable_cache(readRows, ["category-art-v1"], { tags: [CATEGORY_ART_TAG], revalidate: 60 });

/** Labelled example pictures for local screenshots only (development, `?art_mock=1`). */
function mockArt(): Map<string, FamilyArt> {
  const svg = (label: string, ink: string) =>
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect x="150" y="170" width="300" height="230" rx="28" fill="${ink}"/><rect x="200" y="400" width="200" height="40" rx="10" fill="${ink}" fill-opacity="0.7"/>` +
        `<text x="300" y="300" text-anchor="middle" font-family="Segoe UI, Arial" font-weight="700" font-size="44" fill="#0a2d23">MOCK</text><text x="300" y="520" text-anchor="middle" font-family="Segoe UI, Arial" font-size="30" fill="${ink}">${label}</text></svg>`,
    )}`;
  const art = new Map<string, FamilyArt>();
  FAMILIES.forEach((family, i) => {
    if (i % 2 === 0) art.set(family.slug, { image: svg(family.name.replace("&", "and"), "#f2d34f"), tint: (["green", "deep_green", "dark_gold"] as const)[i % 3] });
    else if (i % 3 === 0) art.set(family.slug, { image: null, tint: "dark_gold" });
  });
  return art;
}

export async function getCategoryArt(mock?: string): Promise<Map<string, FamilyArt>> {
  if (process.env.NODE_ENV === "development" && mock === "1") return mockArt();
  try {
    return artFromRows(await cachedRows(), process.env.NEXT_PUBLIC_SUPABASE_URL, (slug) => known.has(slug));
  } catch {
    return new Map();
  }
}
