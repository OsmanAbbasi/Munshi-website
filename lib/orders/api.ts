import "server-only";
import type { OrderReturn, ProtectedOrderFields } from "../protected";
// Order calls. Each call carries the signed-in user's access
// token; the catalogue service finds the buyer or store from it and limits everything
// to their own orders. Nothing here holds a service-role key.
import { redirect } from "next/navigation";
import { callAccounts, type ServiceResult } from "../accounts/service";
import { currentAccount } from "../accounts/session";

export async function ordersCall<T>(path: string, payload: Record<string, unknown> = {}): Promise<ServiceResult<T>> {
  const account = await currentAccount();
  if (!account) return { ok: false, error: "signed_out" };
  return callAccounts<T>(path, { ...payload, access_token: account.accessToken });
}

/** For buyer pages: the data, a redirect to sign-in when signed out, or the error code. */
export async function buyerPage<T>(path: string, payload: Record<string, unknown>, next: string): Promise<{ data: T; error: null } | { data: null; error: string }> {
  const result = await ordersCall<T>(path, payload);
  if (!result.ok && result.error === "signed_out") redirect(`/signin?next=${encodeURIComponent(next)}`);
  return result.ok ? { data: result.data, error: null } : { data: null, error: result.error };
}

export type Address = {
  id: string;
  label: string | null;
  recipient_name: string;
  phone_e164: string;
  address_line: string;
  area: string | null;
  city: string;
  notes: string | null;
  is_default: boolean;
};

export type PreviewItem = { product_id: string; product_name: string; unit_price: number; quantity: number; requested: number; stock: number | null; image_url: string | null;
  // From the price function: the normal price, and the sale or bulk offer label.
  unit_price_original?: number; sale_label?: string | null; offer_label?: string | null };
export type PaymentOption = { id: string | null; kind: string; label: string };
export type PreviewStore = { seller_id: string; store_name: string; items: PreviewItem[]; subtotal: number; saving?: number; payment_options?: PaymentOption[]; protected?: boolean };
export type Preview = { stores: PreviewStore[]; unavailable: string[] };
export type PlaceResult = { orders: { seller_id: string; order_id?: string; order_number?: string; total?: number; error?: string; product_id?: string | null; available?: number | null;
  // "price_changed": the new prices (nothing was placed for that store).
  changed?: { product_id: string; unit_price: number; was_shown: number; label: string | null }[] }[] };

export type OrderSummary = ProtectedOrderFields & {
  id: string;
  order_number: string;
  status: string;
  // How it was sent, and whether it is received (by the buyer, after 10 days, or by Munshi).
  delivery_method?: "courier" | "self" | null;
  courier?: string | null;
  tracking_number?: string | null;
  received_at?: string | null;
  received_by?: "buyer" | "system" | "admin" | null;
  source: string;
  subtotal: number | string | null;
  delivery_fee: number | string | null;
  total: number | string | null;
  payment_method: string;
  payment_status: string;
  delivery_city: string | null;
  cancel_reason: string | null;
  cancelled_by: string | null;
  placed_at: string | null;
  confirmed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  store_name?: string | null;
  order_items?: { product_name: string; quantity: number }[];
};

export type OrderDetail = {
  order: OrderSummary & { buyer_name?: string | null; fee_amount?: number | string | null; fee_status?: string | null; fee_waiver_reason?: string | null };
  items: { product_id: string | null; product_name: string; unit_price: number | string; quantity: number; line_total: number | string }[];
  events: { from_status: string | null; to_status: string; actor: string; note: string | null; created_at: string }[];
  delivery: { recipient_name: string; phone: string; address_line: string; area: string | null; city: string; notes: string | null } | null;
  // The store's account details (buyer: once confirmed) and proof images as short-lived links.
  payment?: { kind: string; account_title: string; account_number: string; bank_name: string | null; instructions: string | null } | null;
  proofs?: { id: string; status: string; reason: string | null; created_at: string; url: string | null }[];
  disputes?: OrderDispute[];
  // A Munshi Protected order's returns.
  returns?: OrderReturn[];
};

/** An order's dispute as both sides see it (evidence is for Munshi only). */
export type OrderDispute = {
  id: string; kind: "delivery" | "payment"; raised_by: "buyer" | "seller"; reason: string; explanation: string | null;
  response: string | null; responded_at: string | null; status: "open" | "resolved"; decision: string | null; admin_note: string | null;
  created_at: string; decided_at: string | null;
};

export type PaymentMethod = { id: string; kind: string; account_title: string; account_number_or_iban: string; bank_name: string | null; instructions: string | null; enabled: boolean; sort_order: number };

export type StoreOrders = { orders: OrderSummary[]; total: number; waiting: number; page: number; page_size: number };
export type Fees = {
  month: string;
  orders: { order_number: string; total: number | string; fee_amount: number | string | null; fee_status: string | null; confirmed_at: string; status: string }[];
  accrued: number;
  waived: number;
  reversed: number;
  settings: { fee_rate: number; fee_minimum: number; fee_waiver_until: string } | null;
  statements: { period_month: string; orders_count: number; fees_total: number | string; waived_total: number | string; status: string; due_on: string | null; paid_at: string | null }[];
};
