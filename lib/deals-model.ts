// The Deals page's sections, filters and sorts. Pure (server and tests). The ranking (store tier, then
// biggest discount, then newest sale; stores with 2 or more lost-dispute strikes left out) comes from the database's
// munshi_deals; prices from its price function. Nothing here works out a price.
import type { Product } from "./catalog-model";
import type { ProductSale } from "./sale-model";

export type DealRank = { product_id: string; tier: number; percent: number; sale_starts_at: string; featured: boolean; verified: boolean };
export type Deal = { product: Product & { sale: ProductSale }; tier: number; percent: number; starts: string; featured: boolean };
export type KonnectDeal = { title: string; category: string | null; store: string; store_name: string; host: string; logo_url: string | null; image_url: string | null;
  regular_price: number; sale_price: number; percent_off: number; synced_at: string; token: string | null };
export type DealSort = "recommended" | "discount" | "ending" | "price";
export type DealFilters = { family: string; min: number; soon: boolean; bulk: boolean; partner: boolean; sort: DealSort; page: number };

const SORTS: DealSort[] = ["recommended", "discount", "ending", "price"];
const MINIMUMS = [10, 20, 30, 50];
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";

export function parseFilters(params: Record<string, string | string[] | undefined>): DealFilters {
  const min = Number(first(params.min));
  const page = Number(first(params.page));
  return {
    family: /^[a-z0-9-]{1,40}$/.test(first(params.family)) ? first(params.family) : "",
    min: MINIMUMS.includes(min) ? min : 0,
    soon: first(params.soon) === "1",
    bulk: first(params.bulk) === "1",
    partner: first(params.partner) === "1",
    sort: SORTS.includes(first(params.sort) as DealSort) ? (first(params.sort) as DealSort) : "recommended",
    page: Number.isInteger(page) && page > 1 && page < 500 ? page : 1,
  };
}

export const filtered = (f: DealFilters) => Boolean(f.family || f.min || f.soon || f.bulk || f.partner || f.sort !== "recommended");
const HOURS_48 = 48 * 3_600_000;
const endsSoon = (d: Deal, now: number) => Date.parse(d.product.sale.ends_at) - now < HOURS_48;
const price = (d: Deal) => (d.product.sale.type === "bulk" ? d.product.sale.price : d.product.sale.sale_price);

/** Products on sale in the database's ranking order, joined with their loaded product (with its sale). */
export function joinDeals(ranks: DealRank[], products: Product[]): Deal[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const out: Deal[] = [];
  for (const r of ranks) {
    const p = byId.get(r.product_id);
    if (p?.sale) out.push({ product: p as Deal["product"], tier: r.tier, percent: r.percent, starts: r.sale_starts_at, featured: r.featured });
  }
  return out;
}

/** The filters and the chosen sort (recommended keeps the database's order). */
export function applyFilters(deals: Deal[], f: DealFilters, familyOf: (p: Product) => string, now: number): Deal[] {
  const list = deals.filter((d) => (!f.family || familyOf(d.product) === f.family) && d.percent >= f.min
    && (!f.soon || endsSoon(d, now)) && (!f.bulk || d.product.sale.type === "bulk"));
  if (f.sort === "discount") return [...list].sort((a, b) => b.percent - a.percent || a.tier - b.tier);
  if (f.sort === "ending") return [...list].sort((a, b) => a.product.sale.ends_at.localeCompare(b.product.sale.ends_at));
  if (f.sort === "price") return [...list].sort((a, b) => price(a) - price(b));
  return list;
}

/** "Ending soon": tiers first, then the nearest end (at most 8, ending within 48 hours). */
export const endingSoon = (deals: Deal[], now: number) =>
  deals.filter((d) => endsSoon(d, now)).sort((a, b) => a.tier - b.tier || a.product.sale.ends_at.localeCompare(b.product.sale.ends_at)).slice(0, 8);

/** "Biggest discounts": tiers first, then the percentage (at most 8). */
export const biggest = (deals: Deal[]) => [...deals].sort((a, b) => a.tier - b.tier || b.percent - a.percent).slice(0, 8);

export type StoreDeal = { seller: NonNullable<Product["sellers"]>; tier: number; featured: boolean; upTo: number; bulk: string | null; count: number };
/** "Stores on sale": each store once, in tier order, with its biggest discount (or its bulk offer). */
export function storesOnSale(deals: Deal[]): StoreDeal[] {
  const byStore = new Map<string, StoreDeal>();
  for (const d of deals) {
    const s = d.product.sellers;
    if (!s) continue;
    const cur = byStore.get(s.id) || { seller: s, tier: d.tier, featured: d.featured, upTo: 0, bulk: null, count: 0 };
    cur.count++;
    if (d.product.sale.type === "bulk") cur.bulk = cur.bulk || d.product.sale.label;
    else cur.upTo = Math.max(cur.upTo, d.percent);
    byStore.set(s.id, cur);
  }
  return [...byStore.values()].sort((a, b) => a.tier - b.tier || b.upTo - a.upTo);
}

/** "Checked 3 hours ago". */
export function checkedAgo(iso: string, now: number): string {
  const minutes = Math.max(1, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 60) return `checked ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? `checked ${hours} ${hours === 1 ? "hour" : "hours"} ago` : `checked ${Math.floor(hours / 24)} days ago`;
}
