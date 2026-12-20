import "server-only";
// Traffic records: searches, product page views and
// counted outbound links are recorded server-side through the catalogue service, never by a
// third-party analytics script. The visitor's IP is sent only so the service can make a
// daily-rotating hash; it is never stored. These calls run after the page is sent.
import { headers } from "next/headers";
import { callAccounts } from "./accounts/service";
import { clientIp } from "./accounts/model";
import type { Product } from "./catalog-model";

export async function requestIp(): Promise<string> {
  const h = await headers();
  return clientIp(h.get("x-forwarded-for"), h.get("x-real-ip"));
}

// Every recorded view, search and banner event is a request to the catalogue
// service, which also serves sign-in, checkout and the dashboards. Crawlers, link previews and
// scripts are not recorded, and one server instance sends at most 300 records a minute for one IP (high enough for
// the many visitors who share one mobile carrier IP; it only stops floods).
const AUTOMATED = /bot|crawl|spider|slurp|archiver|facebookexternalhit|whatsapp|telegrambot|skype|preview|headless|lighthouse|pagespeed|curl|wget|python|httpclient|okhttp|java\/|go-http|node-fetch|undici|axios|scrapy|postman/i;
const RECORDS_PER_MINUTE = 300;
const recent = new Map<string, { at: number; count: number }>();

/** Whether a user agent is a crawler, link preview or script (nothing is recorded for those). */
export function automatedAgent(userAgent: string | null | undefined): boolean {
  const agent = String(userAgent || "");
  return !agent || agent.length > 1000 || AUTOMATED.test(agent);
}

/** At most RECORDS_PER_MINUTE records a minute per IP on this server instance (memory bounded). */
export function withinRecordBudget(ip: string, now = Date.now()): boolean {
  const key = ip || "unknown";
  let entry = recent.get(key);
  if (!entry || now - entry.at >= 60_000) {
    recent.delete(key);
    entry = { at: now, count: 0 };
    recent.set(key, entry);
    while (recent.size > 5000) recent.delete(recent.keys().next().value as string);
  }
  entry.count += 1;
  return entry.count <= RECORDS_PER_MINUTE;
}

/** Whether this request's view, search or banner event should be sent to the catalogue service. */
export async function shouldRecord(ip: string): Promise<boolean> {
  if (automatedAgent((await headers()).get("user-agent"))) return false;
  return withinRecordBudget(ip);
}

/** A Munshi Mart search with the products shown first (at most 20). */
export async function recordSearch(query: string, results: Product[], ip: string) {
  const text = query.trim().slice(0, 300);
  if (!text) return;
  await callAccounts("analytics/search", {
    channel: "web_mart",
    query: text,
    result_count: results.length,
    ip,
    items: results.slice(0, 20).map((p) => ({ product_id: p.id, seller_id: p.seller_id, name: p.product_name })),
  }).catch(() => undefined);
}

/** The redirect for a counted /go/ link, or null when the link is not valid. */
export async function resolveGoLink(token: string, ip: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) || token.length > 2400) return null;
  const result = await callAccounts<{ url: string }>("go", { token, ip });
  if (!result.ok) return null;
  try {
    const url = new URL(result.data.url);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Where a short link (/g/<code>-<letter>) goes: a store's own product page (https only), a Munshi
 * Mart product page, a Konnect search for a product that is no longer listed, or Konnect.
 */
export async function resolveShortLink(code: string, ip: string): Promise<string> {
  if (!/^[A-Za-z0-9]{7}(?:-[a-z])?$/.test(code)) return "/konnect";
  const result = await callAccounts<{ kind: string; url?: string; product_id?: string; query?: string }>("short", { code, ip });
  if (!result.ok) return "/konnect";
  const r = result.data;
  if (r.kind === "external" && r.url) {
    try {
      const url = new URL(r.url);
      return url.protocol === "https:" ? url.href : "/konnect";
    } catch {
      return "/konnect";
    }
  }
  if (r.kind === "mart" && r.product_id && /^[0-9a-f-]{36}$/i.test(r.product_id)) return `/products/${r.product_id}?ref=wa`;
  if (r.kind === "search" && r.query) return `/konnect?${new URLSearchParams({ q: r.query.slice(0, 120), gone: "1" })}`;
  return "/konnect";
}
