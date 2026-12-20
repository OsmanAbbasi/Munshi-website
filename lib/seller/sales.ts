// The seller's Sales tab: types and words. Every rule is checked by the database; these
// only describe the answers.

export type SaleType = "percent" | "amount" | "fixed_price" | "bulk";
export type SaleScope = "all" | "categories" | "products";
export type SaleRow = {
  id: string; name: string; type: SaleType; scope: SaleScope; default_value: number | null; bulk_min_qty: number | null; bulk_percent: number | null;
  starts_at: string; ends_at: string; ended_at: string | null; end_reason: string | null;
  status: "scheduled" | "active" | "ended" | "ended_by_seller" | "ended_by_admin"; product_count: number; categories: string[];
};
export type SaleLimits = { max_days: number; sale_min_percent?: number; sale_max_percent?: number; sale_price_stable_days?: number; sale_cooldown_days?: number };
export type SaleList = { sales: SaleRow[]; categories: string[]; limits: SaleLimits };
export type SaleInput = {
  id?: string; name: string; type: SaleType; scope: SaleScope; default_value?: string; bulk_min_qty?: string; bulk_percent?: string;
  starts_at?: string | null; ends_at?: string | null; categories?: string[]; items?: { product_id: string; value?: string }[];
};
export type PreviewLine = { product_id: string; name: string; price: number; sale_price: number; percent_off: number; value: number | null };
export type Skipped = { product_id: string; name: string | null; reason: string };
export type SaleAnswer = { result: "ok" | "preview" | "refused" | "no_products"; campaign_id?: string; included?: PreviewLine[]; included_count?: number; skipped?: Skipped[]; starts_at?: string; ends_at?: string; max_days?: number };
export type SaleDetail = { sale: SaleRow; items: { product_id: string; value: string | null; name: string | null; price: number | null }[]; categories: string[] };

export const TYPE_TEXT: Record<SaleType, string> = { percent: "Percent off", amount: "Rupees off", fixed_price: "Fixed sale price (chosen products)", bulk: "Bulk offer (buy more, save more)" };
export const SCOPE_TEXT: Record<SaleScope, string> = { all: "Whole store", categories: "Chosen categories", products: "Chosen products" };
export const STATUS_TEXT: Record<SaleRow["status"], string> = { scheduled: "Scheduled", active: "Active", ended: "Ended", ended_by_seller: "Ended early", ended_by_admin: "Ended by Munshi" };

export const REASON_TEXT: Record<string, string> = {
  not_listed: "not a published product of your store",
  no_price: "has no price",
  price_changed_recently: "its price changed in the last 7 days (or it was listed less than 7 days ago)",
  in_another_sale: "already in another scheduled or active sale",
  cooldown: "its last sale ended less than 7 days ago",
  discount_too_small: "the discount would be less than 5%",
  discount_too_large: "the discount would be more than 80%",
  invalid_value: "needs a sale value",
};

export const HELP_TEXT = "Sales can last up to 14 days. A product's price must stay the same for 7 days before it can go on sale, and you can't raise its price during a sale.";

/** "20% off everything", "Rs 500 off 12 products", "Buy 3+, save 10% on Toys". */
export function saleSummary(s: Pick<SaleRow, "type" | "scope" | "default_value" | "bulk_min_qty" | "bulk_percent" | "product_count" | "categories">): string {
  const what = s.type === "bulk" ? `Buy ${s.bulk_min_qty}+, save ${s.bulk_percent}%`
    : s.type === "percent" && s.default_value ? `${Number(s.default_value)}% off`
    : s.type === "amount" && s.default_value ? `Rs ${Number(s.default_value).toLocaleString("en-PK")} off`
    : s.type === "fixed_price" ? "Fixed sale prices" : "Sale prices";
  const where = s.scope === "all" ? "whole store" : s.scope === "categories" ? (s.categories.join(", ") || "categories") : "chosen products";
  return `${what} · ${where} · ${s.product_count} ${s.product_count === 1 ? "product" : "products"}`;
}

/** Date input value from an ISO time, and back. */
export const toLocalInput = (iso: string | null | undefined) => (iso ? new Date(new Date(iso).getTime() + 5 * 3_600_000).toISOString().slice(0, 16) : "");
export const fromLocalInput = (value: string) => (value ? new Date(`${value}:00+05:00`).toISOString() : null);
