import "server-only";
// Admin panel calls. Each call carries the signed-in account's token;
// the catalogue service checks the admin role on every call and answers "not found" otherwise.
// This website never decides who is an admin on its own and holds no service-role key.
import { notFound } from "next/navigation";
import { callAccounts, type ServiceResult } from "../accounts/service";
import { currentAccount } from "../accounts/session";

export async function adminCall<T>(path: string, payload: Record<string, unknown> = {}, timeoutMs?: number): Promise<ServiceResult<T>> {
  const account = await currentAccount();
  if (!account?.admin) return { ok: false, error: "not_found" };
  return callAccounts<T>(`admin/${path}`, { ...payload, access_token: account.accessToken }, timeoutMs);
}

/** For admin pages: the data, a 404 for anyone who is not an admin, or the error code. */
export async function adminPage<T>(path: string, payload: Record<string, unknown> = {}): Promise<{ data: T; error: null } | { data: null; error: string }> {
  const result = await adminCall<T>(path, payload);
  if (!result.ok && (result.error === "not_found" || result.error === "signed_out")) notFound();
  return result.ok ? { data: result.data, error: null } : { data: null, error: result.error };
}

export const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
/** "2026-11" for this month in Pakistan, or a valid month from the address bar. */
export function monthParam(value: string | undefined): string {
  if (value && MONTH.test(value)) return value;
  return new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 7);
}

export type Plan = { id: string; slug: string; name: string; audience: "seller" | "buyer"; limits: Record<string, number>; order_fee_rate: number | null; order_fee_minimum: number | null; fee_waiver_until: string | null; is_default: boolean; active: boolean; protected_fee_rate?: number | null; protected_fee_minimum?: number | null };
export type StoreMonth = {
  month: string; searches_appeared: number; impressions: number; clicks: number; views: number; orders: number; outbound_clicks: number; final?: boolean;
  top_searched: { name: string; impressions: number }[]; top_ordered: { name: string; orders: number }[]; missed_demand: { query: string; searches: number }[];
  utm?: { utm_source: string; utm_medium: string; utm_campaign: string; outbound_clicks: number }[];
};
