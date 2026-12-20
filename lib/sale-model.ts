// Sales as the website shows them. Every price here comes from the database (munshi_live_sale_cards /
// munshi_quote_items, which use munshi_effective_price); this file only checks the values and puts them together.
// Pure (server, browser and tests).

export type ProductSale = {
  /** The normal (base) price. */
  price: number;
  /** The sale price for one piece (a bulk offer: the normal price; its saving needs the quantity). */
  sale_price: number;
  /** The crossed-out price: null when it would not be above the sale price (no "% off" either). */
  was_price: number | null;
  percent_off: number;
  label: string;
  ends_at: string;
  name: string | null;
  type: "percent" | "amount" | "fixed_price" | "bulk";
  bulk_min_qty: number | null;
  bulk_percent: number | null;
};

/** A line's prices for its quantity (cart and product page), from munshi_quote_items. */
export type LinePrice = { unit_price_original: number; unit_price_paid: number; label: string | null; bulk_min_qty: number | null };

const money = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n < 1e10 ? Math.round(n * 100) / 100 : null;
};
const TYPES = ["percent", "amount", "fixed_price", "bulk"] as const;

/** One row of munshi_live_sale_cards() as a product's sale, or null when anything is off. */
export function saleFromRow(row: unknown): ProductSale | null {
  const r = row as Record<string, unknown> | null;
  if (!r) return null;
  const price = money(r.price);
  const sale = money(r.sale_price);
  const type = TYPES.find((t) => t === r.sale_type);
  const ends = typeof r.sale_ends_at === "string" && !Number.isNaN(Date.parse(r.sale_ends_at)) ? r.sale_ends_at : null;
  if (!price || sale === null || !type || !ends || typeof r.sale_label !== "string") return null;
  if (type !== "bulk" && !(sale < price)) return null;
  const was = money(r.was_price);
  const pct = Number(r.percent_off);
  return {
    price,
    sale_price: type === "bulk" ? price : sale,
    was_price: type !== "bulk" && was !== null && was > sale ? was : null,
    percent_off: Number.isInteger(pct) && pct >= 0 && pct < 100 ? pct : 0,
    label: r.sale_label.slice(0, 40),
    ends_at: ends,
    name: typeof r.sale_name === "string" ? r.sale_name.slice(0, 40) : null,
    type,
    bulk_min_qty: Number.isInteger(r.bulk_min_qty) ? (r.bulk_min_qty as number) : null,
    bulk_percent: Number.isInteger(r.bulk_percent) ? (r.bulk_percent as number) : null,
  };
}

/** The price shown on a card for one piece: the sale price, or the normal price for a bulk offer. */
export const cardPrice = (normal: number | null, sale?: ProductSale | null) => (sale && sale.type !== "bulk" ? sale.sale_price : normal);

/** A row of munshi_quote_items as a line price, or null. */
export function lineFromRow(row: unknown): LinePrice | null {
  const r = row as Record<string, unknown> | null;
  const original = money(r?.unit_price_original);
  const paid = money(r?.unit_price_paid);
  if (!original || paid === null || paid > original) return null;
  return { unit_price_original: original, unit_price_paid: paid, label: typeof r?.label === "string" ? r.label.slice(0, 40) : null, bulk_min_qty: Number.isInteger(r?.bulk_min_qty) ? (r!.bulk_min_qty as number) : null };
}

export type StoreSale = { percent: number | null; bulk: string | null; ends_at: string };

/**
 * A store's ribbon and "Sale on" pill: the highest percentage among its products on sale (with that sale's end), or,
 * when it has only bulk offers, the offer text. Null when nothing of the store is on sale.
 */
export function storeSale(sales: (ProductSale | null | undefined)[]): StoreSale | null {
  const list = sales.filter((s): s is ProductSale => Boolean(s));
  if (!list.length) return null;
  const discounted = list.filter((s) => s.type !== "bulk" && s.percent_off >= 1).sort((a, b) => b.percent_off - a.percent_off || a.ends_at.localeCompare(b.ends_at));
  if (discounted.length) return { percent: discounted[0].percent_off, bulk: null, ends_at: discounted[0].ends_at };
  const bulk = list.filter((s) => s.type === "bulk").sort((a, b) => (b.bulk_percent || 0) - (a.bulk_percent || 0))[0];
  if (bulk) return { percent: null, bulk: bulk.label, ends_at: bulk.ends_at };
  const plain = [...list].sort((a, b) => a.ends_at.localeCompare(b.ends_at))[0];
  return { percent: null, bulk: null, ends_at: plain.ends_at };
}

/** "18 Dec, 11:59 pm" in Pakistan time, for the product page. */
export function saleEndText(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  return `${get("day")} ${get("month")}, ${get("hour")}:${get("minute")} ${get("dayPeriod").toLowerCase()}`;
}

/** "18 Dec" in Pakistan time. */
export const saleDay = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short" }).format(new Date(iso));

/** Each store's sale summary, from its products (for "Sale on" pills on store cards). */
export function salesBySeller(products: { seller_id: string; sale?: ProductSale | null }[]): Map<string, StoreSale> {
  const grouped = new Map<string, ProductSale[]>();
  for (const p of products) if (p.sale) grouped.set(p.seller_id, [...(grouped.get(p.seller_id) || []), p.sale]);
  const out = new Map<string, StoreSale>();
  for (const [id, list] of grouped) {
    const summary = storeSale(list);
    if (summary) out.set(id, summary);
  }
  return out;
}

/** The store ribbon's words: "Sale: up to 30% off · ends 18 Dec". */
export function ribbonText(s: StoreSale): string {
  const what = s.percent ? `up to ${s.percent}% off` : s.bulk ? s.bulk : "on now";
  return `${what} · ends ${saleDay(s.ends_at)}`;
}
