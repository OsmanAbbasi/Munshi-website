import "server-only";
// The Deals page's data. The switch (marketplace_settings.deals_page_enabled, public), the ranked list
// (munshi_deals, public; cached with the sales, tag "sales") and the partner deals (the catalogue service signs each
// /go/ link; tag "deals", 5 minutes). A failed read shows fewer deals, never invented ones.
import { unstable_cache } from "next/cache";
import { callAccounts } from "./accounts/service";
import type { DealRank, KonnectDeal } from "./deals-model";
import type { Product } from "./catalog-model";
import { storeTier } from "./store-tier";

export const DEALS_TAG = "deals";
const dev = () => process.env.NODE_ENV === "development";

async function rest(path: string, init?: RequestInit): Promise<unknown> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("not_configured");
  const response = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/${path}`, {
    ...init, headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(6000), cache: "no-store",
  });
  if (!response.ok) throw new Error("deals_unavailable");
  return response.json();
}

const cachedSwitch = unstable_cache(async () => {
  const rows = await rest("marketplace_settings?select=deals_page_enabled&limit=1");
  return Array.isArray(rows) && (rows[0] as { deals_page_enabled?: boolean })?.deals_page_enabled === true;
}, ["deals-switch-v1"], { tags: [DEALS_TAG], revalidate: 60 });

/** Whether the Deals page is on. Off on any failure. Development only: MUNSHI_DEALS_ON=1 shows it for screenshots. */
export async function dealsEnabled(): Promise<boolean> {
  if (dev() && process.env.MUNSHI_DEALS_ON === "1") return true;
  try {
    return await cachedSwitch();
  } catch {
    return false;
  }
}

const cachedRanks = unstable_cache(async () => {
  const rows = await rest("rpc/munshi_deals", { method: "POST", body: JSON.stringify({ p_query: null, p_limit: 200 }) });
  return Array.isArray(rows) ? rows : [];
}, ["deal-ranks-v1"], { tags: ["sales"], revalidate: 60 });

/** The database's ranking of products on sale. With the development sale mock, the same order from the mock sales. */
export async function dealRanks(products: Product[]): Promise<DealRank[]> {
  if (dev() && process.env.MUNSHI_SALE_MOCK === "1") {
    return products.filter((p) => p.sale && p.sellers).map((p) => ({
      product_id: p.id, tier: storeTier(p.sellers!), percent: p.sale!.type === "bulk" ? p.sale!.bulk_percent || 0 : p.sale!.percent_off,
      sale_starts_at: p.created_at, featured: Boolean(p.sellers!.featured), verified: Boolean(p.sellers!.verified_badge),
    })).sort((a, b) => a.tier - b.tier || b.percent - a.percent);
  }
  try {
    const rows = (await cachedRanks()) as Record<string, unknown>[];
    return rows.filter((r) => typeof r.product_id === "string").map((r) => ({
      product_id: String(r.product_id), tier: Number(r.tier) || 4, percent: Number(r.sale_type === "bulk" ? r.bulk_percent : r.percent_off) || 0,
      sale_starts_at: String(r.sale_starts_at || ""), featured: r.featured === true, verified: r.verified === true,
    }));
  } catch {
    return [];
  }
}

const cachedKonnect = unstable_cache(async () => {
  const result = await callAccounts<{ deals: KonnectDeal[] }>("konnect/deals", {});
  if (!result.ok) throw new Error(result.error);
  return result.data.deals;
}, ["konnect-deals-v1"], { tags: [DEALS_TAG], revalidate: 300 });

/** Partner websites' own sales (their prices, as last checked). Development only: MUNSHI_DEALS_ON=1 shows labelled examples. */
export async function konnectDeals(): Promise<KonnectDeal[]> {
  if (dev() && process.env.MUNSHI_DEALS_ON === "1") {
    const at = new Date(Date.now() - 3 * 3_600_000).toISOString();
    return [
      { title: "MOCK 2212 brushless motor", category: "Motors", store: "mock-a", store_name: "MOCK Partner A", host: "partner-a.example", logo_url: null, image_url: null, regular_price: 3000, sale_price: 2400, percent_off: 20, synced_at: at, token: null },
      { title: "MOCK 4S 1500mAh battery", category: "Batteries", store: "mock-b", store_name: "MOCK Partner B", host: "partner-b.example", logo_url: null, image_url: null, regular_price: 5200, sale_price: 3900, percent_off: 25, synced_at: at, token: null },
    ];
  }
  try {
    const deals = await cachedKonnect();
    return Array.isArray(deals) ? deals.filter((d) => d && typeof d.title === "string" && d.sale_price > 0 && d.sale_price < d.regular_price) : [];
  } catch {
    return [];
  }
}
