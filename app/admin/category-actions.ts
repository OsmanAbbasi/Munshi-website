"use server";
// Category picture Server Actions. The catalogue service checks the admin role and the picture and
// writes the audit log; the homepage's cached pictures are refreshed at once (cache tag "category-art").
import { refresh, updateTag } from "next/cache";
import { adminCall } from "../../lib/admin/api";
import { CATEGORY_ART_TAG } from "../../lib/category-art";
import { FAMILIES } from "../../lib/taxonomy";

export async function saveCategoryArt(slug: string, imageUrl: string | null, tint: string | null): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!FAMILIES.some((f) => f.slug === slug)) return { ok: false, error: "invalid_category" };
  const result = await adminCall("categories/save", {
    family_slug: slug,
    image_url: typeof imageUrl === "string" && imageUrl.length <= 500 ? imageUrl : null,
    tint: tint === "green" || tint === "deep_green" || tint === "dark_gold" ? tint : null,
  });
  if (!result.ok) return { ok: false, error: result.error };
  updateTag(CATEGORY_ART_TAG);
  refresh();
  return { ok: true };
}
