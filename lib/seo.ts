// Search-engine metadata for public pages.
// Every indexable page gets its own canonical URL, title and description. The root layout sets no canonical, because
// Next merges metadata shallowly: a canonical there was inherited by every page that did not set one, so /about,
// /products and the category pages all pointed Google at the homepage.
import type { Metadata } from "next";
import { BRAND } from "./brand";
import { formatPrice, firstParam, type Product, type SearchParams } from "./catalog-model";
import { familyFromSlug, placeProduct } from "./taxonomy";
import { cardPrice } from "./sale-model";

/** The Organization logo in the homepage's structured data: 512 x 512 PNG, made by scripts/make-icons.mjs. */
export const LOGO_PATH = "/brand/logo-512.png";

const clean = (text: string | null | undefined) => (text || "").replace(/\s+/g, " ").trim();

/** Shortens at a word boundary, for meta descriptions (Google shows about 155-160 characters). */
export function clip(text: string, max = 160): string {
  const flat = clean(text);
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.–—-]+$/, "")}…`;
}

/** Title, description, canonical and share tags for one page. `title` gets the layout's " | Munshi Mart". */
export function pageMeta({ path, title, description, absolute = false }: { path: string; title: string; description: string; absolute?: boolean }): Metadata {
  const shown = absolute ? title : `${title} | ${BRAND}`;
  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: BRAND, locale: "en_PK", url: path, title: shown, description },
    twitter: { card: "summary_large_image", title: shown, description },
  };
}

/** A product page's title (before " | Munshi Mart"). */
export const productTitle = (name: string) => `${clean(name)} price in Pakistan`;

/** A product page's description: price and store first, so two listings of the same item still differ. */
export function productDescription(product: Product): string {
  const price = cardPrice(product.retail_price, product.sale);
  const store = product.sellers?.store_name || "an independent store";
  const name = clean(product.product_name);
  const lead = price === null ? `${name} at ${store} on ${BRAND}` : `${name}: ${formatPrice(price)} at ${store} on ${BRAND}`;
  const body = clean(product.description);
  const rest = body && body.toLowerCase() !== name.toLowerCase() ? body : `${placeProduct(product).subcategory}. Ask Munshi on WhatsApp; orders go through Munshi.`;
  return clip(`${lead}. ${rest}`);
}

/** The address of a category page, written the same way in links, canonicals and the sitemap. */
export function categoryPath(family: string, sub?: string | null, page = 1): string {
  return `/products?family=${encodeURIComponent(family)}${sub ? `&sub=${encodeURIComponent(sub)}` : ""}${page > 1 ? `&page=${page}` : ""}`;
}

const storesIn = (products: Product[]) => new Set(products.map((p) => p.seller_id)).size;
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-PK")} ${n === 1 ? one : many}`;

/**
 * /products metadata. A category (family, optionally a subcategory) is its own indexable page with its own canonical;
 * the page number stays in it, the sort does not. Search results and the old `category` filter are not indexed.
 */
export function marketplaceMeta(params: SearchParams, products: Product[]): Metadata {
  const search = clean(firstParam(params.search));
  const legacyCategory = clean(firstParam(params.category));
  const family = familyFromSlug(firstParam(params.family));
  const placed = family ? products.map((p) => ({ p, at: placeProduct(p) })).filter(({ at }) => at.family.slug === family.slug) : [];
  const subName = clean(firstParam(params.sub));
  const sub = family && subName && placed.some(({ at }) => at.subcategory === subName) ? subName : null;
  const page = Math.max(1, Number.parseInt(firstParam(params.page), 10) || 1);
  const pageText = page > 1 ? ` (page ${page})` : "";

  if (search || legacyCategory) {
    return {
      title: search ? `“${search.slice(0, 60)}” on the marketplace` : `${legacyCategory.slice(0, 60)} on the marketplace`,
      description: `Search results on ${BRAND}, the marketplace of independent Pakistani stores.`,
      robots: { index: false, follow: true },
    };
  }

  if (family) {
    const shown = sub ? placed.filter(({ at }) => at.subcategory === sub).map(({ p }) => p) : placed.map(({ p }) => p);
    const name = sub || family.name;
    const kinds = sub ? "" : [...new Set(placed.map(({ at }) => at.subcategory))].slice(0, 3).join(", ");
    const description = clip(
      `Compare ${name} prices in Pakistan: ${count(shown.length, "listing")} from ${count(storesIn(shown), "independent store")} on ${BRAND}${kinds ? `, including ${kinds}` : ""}. Ask Munshi on WhatsApp; orders go through Munshi.`,
    );
    return pageMeta({ path: categoryPath(family.slug, sub, page), title: `${name} prices in Pakistan${pageText}`, description });
  }

  return pageMeta({
    path: page > 1 ? `/products?page=${page}` : "/products",
    title: `Marketplace: shop independent stores online in Pakistan${pageText}`,
    description: clip(`Browse ${count(products.length, "product")} from ${count(storesIn(products), "independent Pakistani store")} in one marketplace. Compare prices, then order through Munshi on WhatsApp.`),
  });
}
