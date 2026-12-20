"use server";
// The Sales tab's Server Actions. The catalogue service finds the store from the seller's token and the
// database checks every sale rule; nothing here decides a price.
import { refresh, updateTag } from "next/cache";
import { SALES_TAG } from "../../../lib/sales";
import { dashboardCall } from "../../../lib/seller/api";
import type { SaleAnswer, SaleInput } from "../../../lib/seller/sales";
import type { Product } from "../../../lib/seller/api";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Result<T> = { ok: true; data: T } | { ok: false; error: string; max_days?: number };

function clean(input: SaleInput): SaleInput {
  const str = (v: unknown, max: number) => (v === undefined || v === null ? undefined : String(v).slice(0, max));
  return {
    ...(input.id && UUID.test(input.id) ? { id: input.id } : {}),
    name: String(input.name || "").slice(0, 60), type: input.type, scope: input.scope,
    default_value: str(input.default_value, 12), bulk_min_qty: str(input.bulk_min_qty, 3), bulk_percent: str(input.bulk_percent, 3),
    starts_at: input.starts_at || null, ends_at: input.ends_at || null,
    ...(input.scope === "categories" ? { categories: (input.categories || []).slice(0, 20).map((c) => String(c).slice(0, 40)) } : {}),
    ...(input.scope === "products" ? { items: (input.items || []).slice(0, 500).filter((i) => UUID.test(i.product_id)).map((i) => ({ product_id: i.product_id, ...(i.value ? { value: String(i.value).slice(0, 12) } : {}) })) } : {}),
  };
}

export async function previewSale(input: SaleInput): Promise<Result<SaleAnswer>> {
  return dashboardCall<SaleAnswer>("seller/sales/preview", { sale: clean(input) }) as Promise<Result<SaleAnswer>>;
}

export async function saveSale(input: SaleInput): Promise<Result<SaleAnswer>> {
  const result = await dashboardCall<SaleAnswer>("seller/sales/save", { sale: clean(input) });
  if (result.ok && result.data.result === "ok") { updateTag(SALES_TAG); refresh(); }
  return result as Result<SaleAnswer>;
}

export async function endSale(campaignId: string): Promise<Result<unknown>> {
  if (!UUID.test(campaignId)) return { ok: false, error: "not_found" };
  const result = await dashboardCall("seller/sales/end", { campaign_id: campaignId });
  if (result.ok) { updateTag(SALES_TAG); refresh(); }
  return result as Result<unknown>;
}

export async function addJoinable(campaignId: string): Promise<Result<{ count: number }>> {
  if (!UUID.test(campaignId)) return { ok: false, error: "not_found" };
  const result = await dashboardCall<{ count: number }>("seller/sales/join", { campaign_id: campaignId });
  if (result.ok) { updateTag(SALES_TAG); refresh(); }
  return result as Result<{ count: number }>;
}

/** The store's published products whose names contain the words (for choosing sale products). */
export async function findProducts(query: string, page = 1): Promise<Result<{ products: Pick<Product, "id" | "product_name" | "retail_price" | "category">[]; total: number }>> {
  const result = await dashboardCall<{ products: Product[]; total: number }>("seller/products/list", { status: "active", query: String(query || "").slice(0, 80), page: Number.isInteger(page) && page > 0 ? page : 1 });
  if (!result.ok) return result;
  return { ok: true, data: { total: result.data.total, products: result.data.products.map((p) => ({ id: p.id, product_name: p.product_name, retail_price: p.retail_price, category: p.category })) } };
}
