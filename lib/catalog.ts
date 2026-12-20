import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import {
  isPublicId,
  isPublicProduct,
  normalizeCategory,
  type Product,
  type Seller,
  type ReturnPolicy,
  storePicture,
  storeCover,
  isStoreSlug,
  ratingFrom,
  isFeatured,
} from "./catalog-model";
import { withSales } from "./sales";
import { instanceMemo } from "./memo";

// Explicit public projection: store name and picture only (no seller contact); no buyer data or WhatsApp JIDs,
// wholesale pricing, language settings, or privileged credentials.
const PRODUCT_FIELDS =
  "id,seller_id,product_name,retail_price,price_numeric,quantity,description,category,image_urls,created_at,status,sellers(id,store_name,avatar_url,store_slug,paused_until,verified_badge,disputes_lost,munshi_note,search_penalty,protected_enabled,featured_rank,featured_until),product_rating_summary(total_ratings,average)";
// Lists load the same columns without the description; a search
// matches descriptions with getDescriptionMatches, and a product's own page reads its full row.
const LIST_FIELDS = PRODUCT_FIELDS.replace(",description", "");
// Store pages also load the store's city.
const SELLER_FIELDS = "id,store_name,avatar_url,cover_url,store_slug,city,paused_until,verified_badge,disputes_lost,munshi_note,search_penalty,protected_enabled,featured_rank,featured_until";
// If the database has no cover_url column (PostgreSQL "undefined column", 42703), a store is read without it,
// so store pages keep working.
const SELLER_FIELDS_WITHOUT_COVER = SELLER_FIELDS.replace(",cover_url", "");
export const fixtureMode = () => process.env.MUNSHI_CATALOG_FIXTURES === "1";

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Catalog is not configured");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Some legacy rows stored a WhatsApp internal media reference instead of an
// uploaded public URL. Those hosts never serve the image to a browser, so a
// card would show a broken frame; treat them as "no image" and let the normal
// missing-image state show. This hides nothing real: the bytes are not public.
const UNSERVABLE_IMAGE_HOSTS = [
  "web.whatsapp.com",
  "mmg.whatsapp.net",
  "media.whatsapp.net",
];
function isUnservableImage(url: string): boolean {
  try {
    return UNSERVABLE_IMAGE_HOSTS.includes(new URL(url).hostname.toLowerCase());
  } catch {
    return true;
  }
}

type Row = Record<string, unknown>;
function sellerFromRow(row: Row | null): Seller | null {
  if (!row || typeof row.id !== "string" || !isPublicId(row.id)) return null;
  // No seller contact is loaded or shown: buyers reach sellers through Munshi. Never use whatsapp_number or a JID.
  const avatar = storePicture(row.avatar_url, row.id);
  const cover = storeCover(row.cover_url, row.id);
  const city = typeof row.city === "string" && row.city.trim() ? row.city.trim().slice(0, 80) : null;
  return {
    id: row.id,
    ...(avatar ? { avatar_url: avatar } : {}),
    ...(cover ? { cover_url: cover } : {}),
    ...(isStoreSlug(row.store_slug) ? { store_slug: row.store_slug } : {}),
    ...(city ? { city } : {}),
    // A timed suspension's end, or "infinity" for a banned store (not taking orders).
    ...(typeof row.paused_until === "string" && (row.paused_until === "infinity" || !Number.isNaN(Date.parse(row.paused_until))) ? { paused_until: row.paused_until } : {}),
    ...(row.verified_badge === true ? { verified_badge: true } : {}),
    ...(Number.isInteger(row.disputes_lost) && (row.disputes_lost as number) >= 0 ? { disputes_lost: row.disputes_lost as number } : {}),
    ...(typeof row.munshi_note === "string" && row.munshi_note.trim() ? { munshi_note: row.munshi_note.trim().slice(0, 300) } : {}),
    ...(row.search_penalty === true ? { search_penalty: true } : {}),
    ...(row.protected_enabled === true ? { protected_enabled: true } : {}),
    ...(isFeatured(row, Date.now()) ? { featured: true } : {}),
    store_name:
      typeof row.store_name === "string" && row.store_name.trim()
        ? row.store_name.trim()
        : "Independent store",
  };
}
/**
 * Is Munshi Protected switched on (marketplace_settings, the switch column only)? Off on any
 * failure. In local demo mode it follows MUNSHI_PROTECTED_DEMO=1.
 */
// Read at most once a minute per server instance.
const protectedSwitch = instanceMemo(async (): Promise<boolean> => {
  const { data, error } = await client().from("marketplace_settings").select("protected_payments_enabled")
    .limit(1).abortSignal(AbortSignal.timeout(5000)).maybeSingle();
  if (error) throw new Error("Settings request failed");
  return data?.protected_payments_enabled === true;
}, { ttlMs: 60_000, staleMs: 10 * 60_000 });
export const getProtectedSwitch = cache(async (): Promise<boolean> => {
  if (fixtureMode()) return process.env.MUNSHI_PROTECTED_DEMO === "1";
  try {
    return await protectedSwitch();
  } catch {
    return false;
  }
});

/** No Protected badge, shield or wording anywhere while the switch is off. */
const gateSeller = (on: boolean) => <T extends Seller | null>(seller: T): T => {
  if (on || !seller || !seller.protected_enabled) return seller;
  const copy = { ...seller };
  delete copy.protected_enabled;
  return copy as T;
};
const gateProduct = (on: boolean) => (product: Product): Product => (product.sellers ? { ...product, sellers: gateSeller(on)(product.sellers) } : product);

function productFromRow(row: Row): Product {
  const rawPrice = row.price_numeric ?? row.retail_price;
  const price =
    rawPrice === null || rawPrice === ""
      ? NaN
      : Number(String(rawPrice).replace(/,/g, ""));
  const quantity =
    row.quantity == null || row.quantity === "" ? NaN : Number(row.quantity);
  const related = Array.isArray(row.sellers) ? row.sellers[0] : row.sellers;
  return {
    id: String(row.id),
    seller_id: String(row.seller_id),
    product_name: String(row.product_name || "Untitled product"),
    retail_price: Number.isFinite(price) && price >= 0 ? price : null,
    quantity:
      Number.isFinite(quantity) && quantity >= 0 ? Math.floor(quantity) : null,
    description: typeof row.description === "string" ? row.description : "",
    category: normalizeCategory(row.category),
    image_urls: Array.isArray(row.image_urls)
      ? row.image_urls.filter(
          (url): url is string =>
            typeof url === "string" &&
            ((fixtureMode() && url.startsWith("/fixtures/")) ||
              (/^https:\/\//i.test(url) && !isUnservableImage(url))),
        )
      : [],
    created_at: typeof row.created_at === "string" ? row.created_at : "",
    sellers: sellerFromRow(related as Row | null),
    rating: ratingFrom(row.product_rating_summary),
  };
}

export type CatalogResult<T> = { data: T; error: string | null };
const catalogError =
  "We couldn’t load the catalog. Please try again in a moment.";

// Resolve just the saved IDs, rather than downloading the entire marketplace.
export async function getProductsByIds(
  ids: string[],
): Promise<CatalogResult<Product[]>> {
  if (!ids.length) return { data: [], error: null };
  if (ids.length > 100 || ids.some((id) => !isPublicId(id)))
    return { data: [], error: "Invalid saved product IDs." };
  try {
    if (fixtureMode()) {
      const result = await getProducts();
      return {
        data: result.data.filter((p) => ids.includes(p.id)),
        error: result.error,
      };
    }
    const { data, error } = await client()
      .from("products")
      .select(PRODUCT_FIELDS)
      .eq("status", "active")
      .in("id", ids)
      .abortSignal(AbortSignal.timeout(8000));
    if (error) throw new Error("Saved products request failed");
    return {
      data: await withSales((data || [])
        .filter((row) => isPublicProduct(row.status))
        .map(productFromRow).map(gateProduct(await getProtectedSwitch()))),
      error: null,
    };
  } catch {
    return { data: [], error: catalogError };
  }
}

/**
 * Every list page (home, marketplace, stores, deals, sitemap, a store's page and a product page's "more"
 * sections) needs the whole catalogue. Lists share one copy per server instance, read at most every 10 minutes, without
 * descriptions; a store's list is that copy filtered. Sale prices, featured stores and the Protected switch are still
 * applied on every view. A change made on WhatsApp, the dashboard or the admin panel reaches lists within 10 minutes;
 * a product's own page, the cart and checkout always read live.
 */
const CATALOG_TTL_MS = 10 * 60_000;
const catalogRows = instanceMemo(async (): Promise<Row[]> => {
  const db = client();
  const rows: Row[] = [];
  // Page through the PostgREST row cap rather than silently dropping listings.
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db
      .from("products")
      .select<string, Row>(LIST_FIELDS)
      .eq("status", "active")
      .order("id")
      .range(offset, offset + 499)
      .abortSignal(AbortSignal.timeout(8000));
    if (error) throw new Error("Catalog request failed");
    rows.push(...(data || []));
    if (!data || data.length < 500) break;
  }
  return rows;
}, { ttlMs: CATALOG_TTL_MS, staleMs: 30 * 60_000 });

export const getProducts = cache(
  async (sellerId?: string): Promise<CatalogResult<Product[]>> => {
    if (sellerId && !isPublicId(sellerId)) return { data: [], error: null };
    try {
      let rows: Row[] = [];
      if (fixtureMode()) {
        const { fixtureProducts, fixtureHiddenProducts } =
          await import("./fixtures");
        rows = [...fixtureProducts, ...fixtureHiddenProducts].filter(
          (p) => !sellerId || p.seller_id === sellerId,
        );
      } else {
        rows = (await catalogRows()).filter((row) => !sellerId || row.seller_id === sellerId);
      }
      return {
        data: await withSales(rows
          .filter((row) => isPublicProduct(row.status))
          .map(productFromRow).map(gateProduct(await getProtectedSwitch()))),
        error: null,
      };
    } catch {
      return { data: [], error: catalogError };
    }
  },
);

/**
 * Lists have no descriptions, so a search (the marketplace or a store's page) asks Supabase only for the ids of active
 * products whose description contains the words; filterProducts counts them as matches. Empty on any failure (the
 * name, category and store still match).
 */
export const getDescriptionMatches = cache(
  async (search: string, sellerId?: string): Promise<ReadonlySet<string>> => {
    const term = search.trim().toLowerCase();
    if (!term || term.length > 200 || (sellerId && !isPublicId(sellerId))) return new Set();
    try {
      if (fixtureMode()) {
        const { fixtureProducts } = await import("./fixtures");
        return new Set(fixtureProducts.filter((p) => (!sellerId || p.seller_id === sellerId) && String(p.description || "").toLowerCase().includes(term)).map((p) => String(p.id)));
      }
      // The words are matched literally: LIKE's own wildcards are escaped, and PostgREST's "*" wildcard becomes "_".
      const pattern = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`).replace(/\*/g, "_")}%`;
      let query = client().from("products").select("id").eq("status", "active").ilike("description", pattern);
      if (sellerId) query = query.eq("seller_id", sellerId);
      const { data, error } = await query.limit(1000).abortSignal(AbortSignal.timeout(8000));
      if (error) return new Set();
      return new Set((data || []).map((row) => String(row.id)));
    } catch {
      return new Set();
    }
  },
);

export const getSeller = cache(
  async (id: string): Promise<CatalogResult<Seller | null>> => {
    if (!isPublicId(id)) return { data: null, error: null };
    try {
      if (fixtureMode()) {
        const { fixtureSellers } = await import("./fixtures");
        return {
          data: gateSeller(await getProtectedSwitch())(sellerFromRow(fixtureSellers.find((s) => s.id === id) || null)),
          error: null,
        };
      }
      const read = (fields: string) => client()
        .from("sellers")
        .select(fields)
        .eq("id", id)
        .is("hidden_at", null) // a store an admin hid is not shown
        .abortSignal(AbortSignal.timeout(8000))
        .maybeSingle<Row>();
      let { data, error } = await read(SELLER_FIELDS);
      if (error?.code === "42703") ({ data, error } = await read(SELLER_FIELDS_WITHOUT_COVER));
      if (error) throw new Error("Store request failed");
      return { data: gateSeller(await getProtectedSwitch())(sellerFromRow(data)), error: null };
    } catch {
      return { data: null, error: catalogError };
    }
  },
);

/** A store by its readable link (/store/<slug>). An earlier link of the store gives its current one (redirect). */
export const getSellerBySlug = cache(
  async (slug: string): Promise<CatalogResult<{ seller: Seller; moved: boolean } | null>> => {
    if (!isStoreSlug(slug)) return { data: null, error: null };
    try {
      if (fixtureMode()) {
        const { fixtureSellers } = await import("./fixtures");
        const row = fixtureSellers.find((s) => s.store_slug === slug);
        const seller = gateSeller(await getProtectedSwitch())(sellerFromRow(row || null));
        return { data: seller ? { seller, moved: false } : null, error: null };
      }
      const db = client();
      const read = (fields: string) => db.from("sellers").select(fields).eq("store_slug", slug).is("hidden_at", null)
        .abortSignal(AbortSignal.timeout(8000)).maybeSingle<Row>();
      let { data, error } = await read(SELLER_FIELDS);
      if (error?.code === "42703") ({ data, error } = await read(SELLER_FIELDS_WITHOUT_COVER));
      if (error) throw new Error("Store request failed");
      const seller = gateSeller(await getProtectedSwitch())(sellerFromRow(data));
      if (seller) return { data: { seller, moved: false }, error: null };
      const { data: alias, error: aliasError } = await db.from("store_slug_aliases").select("seller_id").eq("slug", slug)
        .abortSignal(AbortSignal.timeout(8000)).maybeSingle();
      if (aliasError) throw new Error("Store request failed");
      if (!alias || typeof alias.seller_id !== "string") return { data: null, error: null };
      const current = await getSeller(alias.seller_id);
      if (current.error) throw new Error("Store request failed");
      return { data: current.data?.store_slug ? { seller: current.data, moved: true } : null, error: null };
    } catch {
      return { data: null, error: catalogError };
    }
  },
);

/** A store's returns policy (public columns only); null when it has none or the read fails. */
export const getReturnPolicy = cache(async (sellerId: string): Promise<ReturnPolicy | null> => {
  if (!isPublicId(sellerId)) return null;
  try {
    if (fixtureMode()) {
      const { fixtureReturnPolicies } = await import("./fixtures");
      return fixtureReturnPolicies[sellerId] || null;
    }
    const { data, error } = await client()
      .from("store_faq")
      .select("return_policy,change_of_mind_returns")
      .eq("seller_id", sellerId)
      .abortSignal(AbortSignal.timeout(8000))
      .maybeSingle();
    if (error || !data) return null;
    return {
      return_policy: typeof data.return_policy === "string" && data.return_policy.trim() ? data.return_policy.trim().slice(0, 1000) : null,
      change_of_mind_returns: data.change_of_mind_returns === true,
    };
  } catch {
    return null;
  }
});

export const getProduct = cache(
  async (id: string): Promise<CatalogResult<Product | null>> => {
    if (!isPublicId(id)) return { data: null, error: null };
    try {
      if (fixtureMode()) {
        const result = await getProducts();
        return {
          data: result.data.find((p) => p.id === id) || null,
          error: result.error,
        };
      }
      const { data, error } = await client()
        .from("products")
        .select(PRODUCT_FIELDS)
        .eq("id", id)
        .eq("status", "active")
        .abortSignal(AbortSignal.timeout(8000))
        .maybeSingle();
      if (error) throw new Error("Product request failed");
      return {
        data:
          data && isPublicProduct(data.status) ? (await withSales([gateProduct(await getProtectedSwitch())(productFromRow(data))]))[0] : null,
        error: null,
      };
    } catch {
      return { data: null, error: catalogError };
    }
  },
);
