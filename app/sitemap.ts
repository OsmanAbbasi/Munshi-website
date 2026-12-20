import type { MetadataRoute } from "next";
import { getProducts } from "../lib/catalog";
import { buildStoreDirectory, sellerHref } from "../lib/catalog-model";
import { FAMILIES, familyCounts, presentSubcategories } from "../lib/taxonomy";
import { SITE_URL } from "../lib/brand";
import { categoryPath } from "../lib/seo";

// Reads the live catalogue on request, so newly published listings appear
// without a redeploy. Matches the site's force-dynamic catalogue policy.
export const dynamic = "force-dynamic";

import { dealsEnabled } from "../lib/deals";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Next writes <loc> as given, without XML escaping, so the "&" in a category address is escaped here.
  const url = (path: string) => `${SITE_URL}${path}`.replace(/&/g, "&amp;");
  const staticEntries: MetadataRoute.Sitemap = [
    { url: url("/"), changeFrequency: "daily", priority: 1 },
    { url: url("/products"), changeFrequency: "daily", priority: 0.9 },
    { url: url("/stores"), changeFrequency: "daily", priority: 0.8 },
    // The Deals page, only while it is on.
    ...((await dealsEnabled()) ? [{ url: url("/deals"), changeFrequency: "daily" as const, priority: 0.8 }] : []),
    { url: url("/konnect"), changeFrequency: "weekly", priority: 0.6 },
    { url: url("/seller"), changeFrequency: "monthly", priority: 0.5 },
    { url: url("/connect"), changeFrequency: "monthly", priority: 0.4 },
    { url: url("/about"), changeFrequency: "monthly", priority: 0.4 },
    { url: url("/help"), changeFrequency: "monthly", priority: 0.4 },
    { url: url("/contact"), changeFrequency: "yearly", priority: 0.3 },
    { url: url("/seller/terms"), changeFrequency: "yearly", priority: 0.2 },
  ];

  // A catalogue failure must not produce a sitemap that delists every product,
  // so on error we publish only the stable pages.
  const { data, error } = await getProducts();
  if (error) return staticEntries;

  const counts = familyCounts(data);
  // Category pages: each family with stock, and each of its subcategories with stock (the same addresses as the
  // pages' canonical links, lib/seo.ts categoryPath).
  const familyEntries: MetadataRoute.Sitemap = FAMILIES.filter(
    (family) => (counts.get(family.slug) || 0) > 0,
  ).flatMap((family) => [
    { url: url(categoryPath(family.slug)), changeFrequency: "weekly" as const, priority: 0.7 },
    ...presentSubcategories(data, family.slug).map((sub) => ({
      url: url(categoryPath(family.slug, sub)),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ]);

  const productEntries: MetadataRoute.Sitemap = data.map((product) => ({
    url: url(`/products/${product.id}`),
    lastModified: new Date(product.created_at),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const storeEntries: MetadataRoute.Sitemap = buildStoreDirectory(data).map(
    (store) => ({
      url: url(sellerHref(store.seller.id, store.seller.store_slug)),
      lastModified: new Date(store.latest),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    }),
  );

  return [
    ...staticEntries,
    ...familyEntries,
    ...storeEntries,
    ...productEntries,
  ];
}
