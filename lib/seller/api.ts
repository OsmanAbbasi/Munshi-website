import "server-only";
// Seller dashboard calls. Each call carries the signed-in seller's
// access token; the catalogue service checks it and limits everything to their store.
import { redirect } from "next/navigation";
import { callAccounts, type ServiceResult } from "../accounts/service";
import { currentAccount } from "../accounts/session";

export async function dashboardCall<T>(path: string, payload: Record<string, unknown> = {}): Promise<ServiceResult<T>> {
  const account = await currentAccount();
  if (!account) return { ok: false, error: "signed_out" };
  return callAccounts<T>(path, { ...payload, access_token: account.accessToken });
}

/** For pages: the data, or a redirect when signed out / no store, or the error code. */
export async function dashboardPage<T>(path: string, payload: Record<string, unknown> = {}): Promise<{ data: T; error: null } | { data: null; error: string }> {
  const result = await dashboardCall<T>(path, payload);
  if (!result.ok && result.error === "signed_out") redirect("/seller/signin");
  if (!result.ok && result.error === "no_seller_account") redirect("/seller/register");
  return result.ok ? { data: result.data, error: null } : { data: null, error: result.error };
}

export type Product = {
  id: string;
  product_name: string;
  retail_price: string | null;
  wholesale_price: string | null;
  quantity: string | null;
  description: string | null;
  brand: string | null;
  category: string | null;
  color: string | null;
  condition: string | null;
  status: "active" | "inactive" | string;
  image_urls: string[] | null;
  created_at: string;
  updated_at: string | null;
  /** Unpublished products only: the Pakistan date (YYYY-MM-DD) the daily clean-up deletes it. */
  deletes_on?: string | null;
};

export type ChecklistItem = { item: string; done: boolean; skipped: boolean; available: boolean };

export type DashboardHome = {
  // Notices from Munshi (a logo or cover an admin removed, with the reason).
  notices?: { id: string; kind: string; reason: string | null; created_at: string }[];
  seller: { id: string; store_name: string | null; status: string; city: string | null; primary_category: string | null; avatar_url: string | null; has_pickup_address: boolean; store_slug?: string | null; slug_changed_at?: string | null };
  // An active suspension or ban (until when, and why).
  restriction?: { restricted: boolean; kind?: string; until?: string | null; reason?: string | null };
  phone: string | null;
  checklist: ChecklistItem[];
  progress: { complete: number; total: number };
  overview: {
    products: { active: number; inactive: number };
    orders: Record<string, number>;
    most_viewed: { product_id: string; product_name: string; views: number }[];
  };
  usage: null | { exempt: boolean; document: { used: number; limit: number }; image_searches: { used: number; limit: number } | null; ai_generations: { used: number; limit: number } | null };
};

export type Faq = { delivery_areas: string | null; delivery_time: string | null; return_policy: string | null; warranty: string | null; qa: { q: string; a: string }[]; change_of_mind_returns?: boolean };
export type Profile = { store_name: string; city: string; primary_category: string; pickup_address: string; avatar_url: string | null; cover_url?: string | null; status: string };
