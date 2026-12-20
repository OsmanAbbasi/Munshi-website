import "server-only";
// Signed requests to the catalogue service's /accounts endpoints, which hold the
// Supabase service-role key. This website holds only ACCOUNTS_SERVICE_SECRET, which
// opens no other endpoint.
import { signedHeaders } from "./model";

export type Session = { access_token: string; refresh_token: string; expires_in: number };
export type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };

export function accountsConfigured(): boolean {
  return /^https:\/\/[^/]+/.test(process.env.ACCOUNTS_SERVICE_URL || "") && (process.env.ACCOUNTS_SERVICE_SECRET || "").length >= 32;
}

// `timeoutMs`: most calls answer within seconds; admin store reads (Sync now, Find settings,
// Test connection) read a store's website and may need up to about 45 seconds.
export async function callAccounts<T>(path: string, payload: Record<string, unknown>, timeoutMs = 20_000): Promise<ServiceResult<T>> {
  if (!accountsConfigured()) return { ok: false, error: "not_configured" };
  const body = JSON.stringify(payload);
  try {
    const response = await fetch(`${process.env.ACCOUNTS_SERVICE_URL!.replace(/\/+$/, "")}/accounts/${path}`, {
      method: "POST",
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "Content-Type": "application/json", ...(await signedHeaders(process.env.ACCOUNTS_SERVICE_SECRET!, body)) },
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) return { ok: false, error: typeof data?.error === "string" ? data.error : "unavailable" };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}
