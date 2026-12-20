// Category pictures as the website uses them. Pure (server, browser and tests).
export type Tint = "green" | "deep_green" | "dark_gold";
export type FamilyArt = { image: string | null; tint: Tint };
const TINTS: Tint[] = ["green", "deep_green", "dark_gold"];

/** Munshi's own category pictures only (the category-art bucket on this site's Supabase project). */
export function categoryPicture(value: unknown, supabaseUrl: string | undefined): string | null {
  if (typeof value !== "string" || !supabaseUrl) return null;
  let host: string;
  try {
    host = new URL(supabaseUrl).host;
  } catch {
    return null;
  }
  const escaped = host.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^https://${escaped}/storage/v1/object/public/category-art/category-[0-9a-f-]{36}\\.webp$`).test(value) ? value : null;
}

/** Rows from category_art → art by family slug (known families only). The default tint is green. */
export function artFromRows(rows: unknown, supabaseUrl: string | undefined, known: (slug: string) => boolean): Map<string, FamilyArt> {
  const art = new Map<string, FamilyArt>();
  if (!Array.isArray(rows)) return art;
  for (const raw of rows.slice(0, 200)) {
    const r = raw as Record<string, unknown>;
    if (typeof r.family_slug !== "string" || !known(r.family_slug)) continue;
    art.set(r.family_slug, { image: categoryPicture(r.image_url, supabaseUrl), tint: TINTS.includes(r.tint as Tint) ? (r.tint as Tint) : "green" });
  }
  return art;
}

export const artFor = (art: Map<string, FamilyArt>, slug: string): FamilyArt => art.get(slug) || { image: null, tint: "green" };
