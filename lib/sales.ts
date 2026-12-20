import "server-only";
// Products on sale, read with the anonymous key through munshi_live_sale_cards(), cached
// for 60 seconds (tag "sales") and merged into products by id. A failed read shows normal prices (never invented
// ones); the order is always priced by the database anyway. Line prices for a quantity (cart, product page) come from
// munshi_quote_items.
import { unstable_cache } from "next/cache";
import { lineFromRow, saleFromRow, type LinePrice, type ProductSale } from "./sale-model";
import type { Product } from "./catalog-model";

export const SALES_TAG = "sales";

async function rest(path: string, body: unknown): Promise<unknown> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  const response = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/rpc/${path}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("sales_unavailable");
  return response.json();
}

const cachedCards = unstable_cache(async () => {
  const rows = await rest("munshi_live_sale_cards", {});
  return Array.isArray(rows) ? rows : [];
}, ["sale-cards-v1"], { tags: [SALES_TAG], revalidate: 60 });

/**
 * Development only (`MUNSHI_SALE_MOCK=1` when starting `next dev`): labelled example sales on some products, for
 * screenshots. Never on the live site.
 */
function mockSale(product: Product, index: number): ProductSale | null {
  const price = product.retail_price;
  if (!price || index % 3 !== 0) return null;
  const hours = index % 2 ? 30 : 24 * 9;
  const ends = new Date(Date.now() + hours * 3_600_000).toISOString();
  if (index % 9 === 0) {
    return { price, sale_price: price, was_price: null, percent_off: 0, label: "Buy 3+, save 10%", ends_at: ends, name: "MOCK bulk offer", type: "bulk", bulk_min_qty: 3, bulk_percent: 10 };
  }
  const pct = index % 2 ? 20 : 35;
  const sale = Math.round((price * (100 - pct)) / 100);
  return { price, sale_price: sale, was_price: price, percent_off: pct, label: `${pct}% off`, ends_at: ends, name: "MOCK winter sale", type: "percent", bulk_min_qty: null, bulk_percent: null };
}
const mockMode = () => process.env.NODE_ENV === "development" && process.env.MUNSHI_SALE_MOCK === "1";

/** The products with their sale (if any) attached. */
export async function withSales(products: Product[]): Promise<Product[]> {
  if (!products.length) return products;
  if (mockMode()) {
    // Chosen by the product's id, so a product has the same mock sale in lists and on its own page.
    return products.map((p) => ({ ...p, sale: mockSale(p, parseInt(p.id.replace(/-/g, "").slice(-4), 16) || 1) }));
  }
  let rows: unknown[] = [];
  try {
    rows = await cachedCards();
  } catch {
    return products;
  }
  const byId = new Map<string, ProductSale>();
  for (const row of rows) {
    const id = (row as { product_id?: unknown })?.product_id;
    const sale = saleFromRow(row);
    if (typeof id === "string" && sale) byId.set(id, sale);
  }
  return products.map((p) => (byId.has(p.id) && byId.get(p.id)!.price === p.retail_price ? { ...p, sale: byId.get(p.id)! } : p));
}

/** Prices for these lines at their quantities (bulk offers apply from their minimum). */
export async function linePrices(items: { product_id: string; quantity: number }[], products: Product[] = []): Promise<Record<string, LinePrice>> {
  if (!items.length) return {};
  if (mockMode()) {
    // Development mock only: the mock sales' prices, worked out on this server for screenshots.
    const out: Record<string, LinePrice> = {};
    for (const item of items) {
      const p = products.find((x) => x.id === item.product_id);
      if (!p?.sale || !p.retail_price) continue;
      const paid = p.sale.type === "bulk" ? (item.quantity >= (p.sale.bulk_min_qty || 99) ? Math.round((p.retail_price * (100 - (p.sale.bulk_percent || 0))) / 100) : p.retail_price) : p.sale.sale_price;
      out[p.id] = { unit_price_original: p.retail_price, unit_price_paid: paid, label: p.sale.label, bulk_min_qty: p.sale.bulk_min_qty };
    }
    return out;
  }
  try {
    const rows = await rest("munshi_quote_items", { p_items: items.slice(0, 100) });
    const out: Record<string, LinePrice> = {};
    for (const row of Array.isArray(rows) ? rows : []) {
      const id = (row as { product_id?: unknown })?.product_id;
      const line = lineFromRow(row);
      if (typeof id === "string" && line) out[id] = line;
    }
    return out;
  } catch {
    return {};
  }
}
