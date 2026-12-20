"use server";
// Admin panel Server Actions. The catalogue service checks the admin
// role, validates every value and writes the audit log on every call.
import { refresh, updateTag } from "next/cache";
import { adminCall } from "../../lib/admin/api";

export type AdminState = { error?: string; saved?: boolean; message?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (form: FormData, name: string, max = 500) => String(form.get(name) ?? "").slice(0, max).trim();
const done = async (path: string, payload: Record<string, unknown>, message?: string): Promise<AdminState> => {
  const result = await adminCall<Record<string, unknown>>(path, payload);
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true, message };
};
const id = (value: string) => (UUID.test(value) ? value : "");
// Calls that read a store's website wait longer than the usual 20 seconds.
const STORE_READ_MS = 55_000;

export async function updateSeller(sellerId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const payload: Record<string, unknown> = { seller_id: id(sellerId) };
  if (form.has("plan_id")) payload.plan_id = text(form, "plan_id") || null;
  if (form.has("status")) payload.status = text(form, "status");
  return done("sellers/update", payload);
}

/** Munshi Studio on or off for a Mart store, and "always use the template". */
export async function updateSellerStudio(sellerId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("sellers/update", { seller_id: id(sellerId), studio_enabled: form.get("studio_enabled") === "on", studio_always_template: form.get("studio_always_template") === "on" });
}

/** Remove a store's logo or cover, with the reason the store sees on its dashboard. */
export async function removeStoreBrand(sellerId: string, what: "logo" | "cover", _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("store-brand/remove", { seller_id: id(sellerId), what, reason: text(form, "reason", 300) }, what === "logo" ? "Logo removed; the store sees the reason." : "Cover removed; the store sees the reason.");
}

/** End any store's sale, with the reason the store sees on its dashboard. */
export async function endStoreSale(campaignId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const result = await adminCall("sales/end", { campaign_id: id(campaignId), reason: text(form, "reason", 300) });
  if (!result.ok) return { error: result.error === "reason_required" ? "sale_reason_required" : result.error };
  updateTag("sales");
  refresh();
  return { saved: true, message: "Sale ended; the store sees your reason." };
}

/** Switch the Deals page or the partner deals on or off. */
export async function setDealsSwitch(key: "deals_page_enabled" | "deals_include_konnect", value: boolean): Promise<AdminState> {
  if (!["deals_page_enabled", "deals_include_konnect"].includes(key)) return { error: "invalid_request" };
  const result = await adminCall("deals/update", { [key]: value === true });
  if (!result.ok) return { error: result.error };
  updateTag("deals");
  refresh();
  return { saved: true, message: value ? "Switched on." : "Switched off." };
}

export async function updateBuyer(buyerId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const payload: Record<string, unknown> = { buyer_id: id(buyerId) };
  if (form.has("plan_id")) payload.plan_id = text(form, "plan_id") || null;
  if (form.has("blacklist")) { payload.blacklist = form.get("blacklist") === "on"; payload.reason = text(form, "reason", 300); }
  return done("buyers/update", payload);
}

export async function cancelOrder(orderId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("orders/cancel", { order_id: id(orderId), reason: text(form, "reason", 300) });
}

export async function reverseFee(orderId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("orders/fee-reverse", { order_id: id(orderId), note: text(form, "note", 300) });
}

export async function buildStatements(month: string): Promise<AdminState> {
  const result = await adminCall<{ statements: number }>("fees/build", { month });
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true, message: `${result.data.statements} statement(s) built or updated.` };
}

export async function updateStatement(statementId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("fees/update", { statement_id: id(statementId), status: text(form, "status", 20), note: text(form, "note", 300) });
}

export async function moderate(flagId: string, action: "warn" | "suspend" | "dismiss", _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("moderation/act", { flag_id: id(flagId), action, note: text(form, "note", 500) });
}

export async function updateIntegration(integrationId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const result = await adminCall<{ needs_credentials: boolean }>("integrations/update", {
    integration_id: id(integrationId),
    mode: text(form, "mode", 20),
    search_strategy: text(form, "search_strategy", 20),
    enabled: form.get("enabled") === "on",
    show_on_whatsapp: form.get("show_on_whatsapp") === "on",
    show_on_konnect: form.get("show_on_konnect") === "on",
    show_images_on_konnect: form.get("show_images_on_konnect") === "on",
    // The store's own sale prices on the Deals page.
    show_on_deals: form.get("show_on_deals") === "on",
    // Munshi Studio for this website, and the WhatsApp numbers allowed to use it.
    studio_enabled: form.get("studio_enabled") === "on",
    studio_always_template: form.get("studio_always_template") === "on",
    studio_contacts: text(form, "studio_contacts", 400),
    display_name: text(form, "display_name", 80),
    aliases: text(form, "aliases", 1000),
    adapter_config: { product_path: text(form, "product_path", 200), search_path: text(form, "search_path", 200), sitemap_path: text(form, "sitemap_path", 200), title_suffix: text(form, "title_suffix", 80) },
    sync_interval_minutes: Number(text(form, "sync_interval_minutes", 6)),
    // Store health: only sent when the card shows the box (empty removes the word).
    ...(form.has("health_check_word") ? { health_check_word: text(form, "health_check_word", 40) } : {}),
    // The partner logo (empty removes it).
    ...(form.has("logo_url") ? { logo_url: text(form, "logo_url", 500) || null } : {}),
  });
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true, message: result.data.needs_credentials ? "Saved. This mode needs the store's API keys." : undefined };
}

export type ProbeResult = { platform: string; ok: boolean; count: number; more: boolean; strategy?: string; ms: number; sample: { name: string; price: string | null }[]; error?: string };
export type WebsiteState = AdminState & { report?: { base_url: string; host: string; mode: string; results: ProbeResult[]; recommended: { platform: string; strategy: string } | null; needs_other_settings: boolean }; added?: string };
export type PreviewState = AdminState & { preview?: { strategy: string; count: number | null; products: { name: string; price_text: string | null; url: string; in_stock: boolean | null }[] } };

/** The "Add a website" form's fields, for both Test connection and Add website. */
function website(form: FormData) {
  return {
    base_url: text(form, "base_url", 300),
    display_name: text(form, "display_name", 80),
    platform: ["woocommerce", "shopify", "wix", "html"].includes(text(form, "platform", 20)) ? text(form, "platform", 20) : null,
    mode: ["scrape", "api_read", "api_read_write"].includes(text(form, "mode", 20)) ? text(form, "mode", 20) : "scrape",
    aliases: text(form, "aliases", 1000),
    adapter_config: { product_path: text(form, "product_path", 200), search_path: text(form, "search_path", 200), sitemap_path: text(form, "sitemap_path", 200), title_suffix: text(form, "title_suffix", 80) },
    // Write-only: sent to the catalogue service, which encrypts them; never stored or shown here.
    ...(text(form, "consumer_key", 120) ? { consumer_key: text(form, "consumer_key", 120), consumer_secret: text(form, "consumer_secret", 120) } : {}),
    test_query: text(form, "test_query", 40),
  };
}

export type DiscoverNote = { status: "ok" | "info" | "warn" | "fail"; text: string };
export type DiscoverState = AdminState & {
  found?: {
    host: string; notes: DiscoverNote[]; signs: string[]; blocked: string | null; javascript: boolean; test_query: string;
    settings: { platform: string; adapter_config: { sitemap_path?: string; product_path?: string; title_suffix?: string; search_path?: string } } | null;
    sample: { name: string; price: number | null; currency: string; in_stock: boolean | null; image: boolean; structured: boolean } | null;
    check: ProbeResult | null;
  };
};

/** Find settings: reads the site's public pages and suggests the settings, then checks them. Saves nothing. */
export async function discoverWebsite(_prev: DiscoverState, form: FormData): Promise<DiscoverState> {
  const result = await adminCall<NonNullable<DiscoverState["found"]>>("integrations/discover", { base_url: text(form, "base_url", 300), test_query: text(form, "test_query", 40) }, STORE_READ_MS);
  if (!result.ok) return { error: result.error };
  return { found: result.data };
}

/** Test connection for a website not yet added: nothing is saved. */
export async function probeWebsite(_prev: WebsiteState, form: FormData): Promise<WebsiteState> {
  const result = await adminCall<NonNullable<WebsiteState["report"]>>("integrations/probe", website(form), STORE_READ_MS);
  if (!result.ok) return { error: result.error };
  return { report: result.data };
}

export async function addWebsite(_prev: WebsiteState, form: FormData): Promise<WebsiteState> {
  const result = await adminCall<{ slug: string; platform: string; search_strategy: string }>("integrations/create", website(form));
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true, added: result.data.slug, message: `Saved as "${result.data.slug}" (${result.data.platform}, ${result.data.search_strategy}), switched off. Below: Sync now, check the product preview, then turn on WhatsApp search, Konnect and photos.` };
}

/** The newest products Munshi read from a store (after Sync now). */
export async function previewIntegration(integrationId: string): Promise<PreviewState> {
  const result = await adminCall<NonNullable<PreviewState["preview"]>>("integrations/preview", { integration_id: id(integrationId) });
  if (!result.ok) return { error: result.error };
  return { preview: result.data };
}

export async function saveCredentials(integrationId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  if (form.get("clear") === "on") return done("integrations/credentials", { integration_id: id(integrationId), clear: true }, "Keys removed.");
  return done("integrations/credentials", { integration_id: id(integrationId), consumer_key: text(form, "consumer_key", 120), consumer_secret: text(form, "consumer_secret", 120) }, "Keys stored (encrypted). They are never shown again.");
}

export async function testIntegration(integrationId: string): Promise<AdminState> {
  const result = await adminCall<{ ok: boolean; count?: number; sample?: string[]; error?: string; kind?: string }>("integrations/test", { integration_id: id(integrationId) }, STORE_READ_MS);
  if (!result.ok) return { error: result.error };
  if (!result.data.ok) return { error: result.data.error || "connection_failed" };
  return { saved: true, message: `Connected: ${result.data.count} product(s) ${result.data.kind === "live" ? "found by a live search" : "on the first page"}. ${(result.data.sample || []).join(" · ")}` };
}

/** Delete a store for good: its products and keys too. The admin types the store's slug to confirm. */
export async function deleteIntegration(integrationId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const result = await adminCall<{ slug: string; products_removed: number }>("integrations/delete", { integration_id: id(integrationId), confirm_slug: text(form, "confirm_slug", 80) });
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true, message: `Deleted "${result.data.slug}" and its ${result.data.products_removed} product(s).` };
}

export async function syncIntegration(integrationId: string): Promise<AdminState> {
  const result = await adminCall<{ status: { last_sync_status: string | null; last_sync_error: string | null; product_count: number } | null }>("integrations/sync", { integration_id: id(integrationId) }, STORE_READ_MS);
  if (!result.ok) return { error: result.error };
  refresh();
  // A quick sync (large stores) reads the first products; the background sync does the full copy within about 5 minutes.
  return { saved: true, message: `Sync finished: ${result.data.status?.last_sync_status || "unknown"}, ${result.data.status?.product_count ?? 0} products.${result.data.status?.last_sync_error ? ` ${result.data.status.last_sync_error}.` : ""}` };
}

export async function updatePlan(planId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const limits: Record<string, number | null> = {};
  for (const [key, value] of form.entries()) {
    if (!key.startsWith("limit_")) continue;
    const v = String(value).trim();
    limits[key.slice(6)] = v === "" ? null : Number(v);
  }
  const payload: Record<string, unknown> = { plan_id: id(planId), name: text(form, "name", 80), limits };
  if (form.has("order_fee_rate")) {
    payload.order_fee_rate = Number(text(form, "order_fee_rate", 10)) / 100;
    payload.order_fee_minimum = Number(text(form, "order_fee_minimum", 10));
    payload.fee_waiver_until = text(form, "fee_waiver_until", 10) || null;
    // The Munshi Protected fee (empty: the marketplace settings).
    const prot = text(form, "protected_fee_rate", 10);
    payload.protected_fee_rate = prot === "" ? null : Number(prot) / 100;
    const protMin = text(form, "protected_fee_minimum", 10);
    payload.protected_fee_minimum = protMin === "" ? null : Number(protMin);
  }
  return done("plans/update", payload);
}

/** Moderate one review: remove one photo, hide the comment (stars stay) or remove it. Audited; the buyer is told. */
export async function moderateReview(reviewType: string, reviewId: string, action: string, photo: string | null, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("reviews/moderate", { review_type: reviewType, review_id: id(reviewId), action, ...(photo ? { photo } : {}), reason: text(form, "reason", 300) }, "Done. The buyer will be told.");
}

/** Review disputes: keep, remove the review or reply, hide the comment (stars stay), or add a public Munshi note. */
export async function decideReviewDispute(disputeId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const decision = text(form, "decision", 40);
  const note = text(form, "note", 500);
  // A note on its own means "keep, with a public note".
  const final = decision === "keep" && note ? "admin_note" : decision;
  return done("reviews/decide", { dispute_id: id(disputeId), decision: final, note: note || undefined }, "Decided. Both sides will be told.");
}

/** Order disputes: Munshi's final decision. A note is required for "not delivered" and "not paid". */
export async function decideOrderDispute(disputeId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  // "the store was at fault" adds a strike (only when ticked; never automatic).
  const against = form.get("against_store") === "on";
  return done("order-disputes/decide", { dispute_id: id(disputeId), decision: text(form, "decision", 40), note: text(form, "note", 500) || undefined,
    ...(against ? { against_store: true, public_note: text(form, "public_note", 300) || undefined } : {}) },
    against ? "Decided, with a strike against the store. Both sides will be told." : "Decided. Both sides will be told.");
}

/** A strike for a dispute already decided against the store. */
export async function addStrike(disputeId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("trust/strike", { dispute_id: id(disputeId), public_note: text(form, "public_note", 300) || undefined }, "Strike recorded. The store is told.");
}

/** The identity check after a WhatsApp video call ("checked"), or a rejected request; a note either way. */
export async function verificationDecide(sellerId: string, requestId: string | null, decision: "checked" | "rejected", _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("trust/decide", { seller_id: id(sellerId), request_id: requestId ? id(requestId) : null, decision, note: text(form, "note", 500) },
    decision === "checked" ? "Identity marked checked. The store is told." : "Request rejected. The store is told.");
}

/** Revoke the Verified badge (stays off) or restore it (the criteria decide again). */
export async function badgeRevoke(sellerId: string, revoke: boolean, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("trust/badge", { seller_id: id(sellerId), revoke, note: text(form, "note", 500) }, revoke ? "Badge revoked. The store is told." : "Badge restored if the store meets every condition.");
}

/** A store flagged after a 4th lost dispute has been reviewed and stays. */
export async function strikeReviewDone(sellerId: string): Promise<AdminState> {
  return done("trust/review-done", { seller_id: id(sellerId) }, "Marked reviewed.");
}

/** A banned store: hide it with its products, show them again, or delete them forever (type DELETE). */
export async function storeVisibility(sellerId: string, action: "hide" | "show" | "delete", _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("sellers/visibility", { seller_id: id(sellerId), action, reason: text(form, "reason", 500), ...(action === "delete" ? { confirm: text(form, "confirm", 10) } : {}) },
    action === "hide" ? "Hidden. The store and its products are off the marketplace." : action === "show" ? "Shown again." : "Deleted forever.");
}

/** Warning, suspension (24 h, 48 h or a number of hours), ban or lift, with a reason. Audited; the person is told on WhatsApp. */
export async function accountAction(role: "buyer" | "seller", userId: string, kind: "warning" | "suspension" | "ban" | "lift", _prev: AdminState, form: FormData): Promise<AdminState> {
  const hours = kind === "suspension" ? Number(text(form, "hours", 4) === "custom" ? text(form, "custom_hours", 4) : text(form, "hours", 4)) : undefined;
  return done("accounts/act", { role, user_id: id(userId), kind, reason: text(form, "reason", 500), ...(hours !== undefined ? { hours } : {}) },
    kind === "lift" ? "Lifted. They will be told." : "Done. They will be told on WhatsApp.");
}

// ---- Munshi Protected -------------------------------------------------------------------------
/** The switch, Munshi's account, the terms and their version, and the return window. */
export async function saveProtectedSettings(_prev: AdminState, form: FormData): Promise<AdminState> {
  return done("protected/settings/update", {
    munshi_account_title: text(form, "munshi_account_title", 80), munshi_bank_name: text(form, "munshi_bank_name", 80),
    munshi_account_number: text(form, "munshi_account_number", 40), protected_terms_text: String(form.get("protected_terms_text") ?? "").slice(0, 8000),
    protected_terms_version: text(form, "protected_terms_version", 20), return_window_hours: Number(text(form, "return_window_hours", 4) || 72),
    protected_payments_enabled: form.get("protected_payments_enabled") === "on",
    payout_day: Number(text(form, "payout_day", 2) || 1),
  }, "Saved.");
}

export async function confirmProtectedPayment(orderId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("protected/confirm", { order_id: id(orderId), reference: text(form, "reference", 80) }, "Payment confirmed. The store is told to ship.");
}

export async function rejectProtectedProof(orderId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("protected/reject-proof", { order_id: id(orderId), reason: text(form, "reason", 300) }, "The buyer is asked for a new proof.");
}

export async function refundProtected(orderId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("protected/refund", { order_id: id(orderId), amount: Number(text(form, "amount", 12)), reference: text(form, "reference", 80), note: text(form, "note", 300) || undefined }, "Refund recorded. The buyer is told.");
}

export async function decideReturn(returnId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const decision = text(form, "decision", 20);
  return done("protected/return/decide", { return_id: id(returnId), decision, note: text(form, "note", 500),
    ...(decision === "refund_partial" ? { amount: Number(text(form, "amount", 12)) } : {}), ...(decision === "reject" ? {} : { reference: text(form, "reference", 80) }) },
    "Decided. Both sides are told.");
}

// ---- Payouts -----------------------------------------------------------------------------------
export async function generatePayouts(): Promise<AdminState> {
  return done("protected/payouts/generate", {}, "Payouts made for every store with ready orders.");
}

export async function markPayoutPaid(payoutId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  return done("protected/payout/paid", { payout_id: id(payoutId), reference: text(form, "reference", 80) }, "Marked paid. The ledger records it.");
}

export async function cancelPayout(payoutId: string): Promise<AdminState> {
  return done("protected/payout/cancel", { payout_id: id(payoutId) }, "Cancelled. Its orders go into the next payout.");
}

// ---- WhatsApp result limits and featured stores ------------------------------------------------
export async function saveSearchLimits(_prev: AdminState, form: FormData): Promise<AdminState> {
  const payload: Record<string, number> = {};
  for (const key of ["wa_munshi_personal", "wa_external_personal", "wa_munshi_group", "wa_external_group"]) payload[key] = Number(text(form, key, 3));
  return done("search/update", payload, "Saved. WhatsApp uses it within a minute.");
}

/** Feature a store (order 1-99, optional end date) or stop featuring it (empty order). */
export async function setFeatured(kind: "store" | "seller", targetId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const rank = text(form, "rank", 3);
  const until = text(form, "until", 10);
  // A Munshi Mart store's internal note (admins only), when the form has one.
  const note = form.has("note") ? { note: text(form, "note", 300) } : {};
  return done("search/featured", { kind, id: id(targetId), rank: rank === "" ? null : Number(rank), until: until ? `${until}T23:59:59+05:00` : null, ...note },
    rank === "" ? "No longer featured." : "Featured.");
}

// ---- Munshi Studio ---------------------------------------------------------------
const STUDIO_LIMITS = ["studio_images", "bg_removals", "image_searches", "ai_generations"];
const STUDIO_TYPES = ["mart_normal", "mart_verified", "mart_protected", "website"];
const NUMBER_SETTINGS = ["serper_credit_floor", "serpapi_monthly_cap", "ai_generation_daily_global", "studio_jobs_daily_global",
  "studio_batch_max_whatsapp", "studio_batch_max_dashboard", "studio_temp_link_days"];
const studioError = (error: string) => (error === "invalid_limit" ? "invalid_limits" : error);
const studioDone = async (path: string, payload: Record<string, unknown>, message: string): Promise<AdminState> => {
  const result = await adminCall<Record<string, unknown>>(`studio/${path}`, payload);
  if (!result.ok) return { error: studioError(result.error) };
  refresh();
  return { saved: true, message };
};
const storeKind = (kind: string) => (kind === "seller" || kind === "integration" ? kind : "");

/** The search budget and Studio settings; only the fields on the form are sent. */
export async function saveStudioSettings(_prev: AdminState, form: FormData): Promise<AdminState> {
  const payload: Record<string, unknown> = {};
  for (const key of NUMBER_SETTINGS) if (form.has(key)) payload[key] = Number(text(form, key, 7));
  if (form.has("searxng_present")) payload.searxng_enabled = form.get("searxng_enabled") === "on";
  return studioDone("settings", payload, "Saved. Studio and WhatsApp use it within a minute; the dashboard at once.");
}

/** The default limits by store type: every cell on the form (unchanged cells are not written to the audit log). */
export async function saveStudioDefaults(_prev: AdminState, form: FormData): Promise<AdminState> {
  const values: Record<string, Record<string, number>> = {};
  for (const key of STUDIO_LIMITS) for (const type of STUDIO_TYPES) {
    const name = `${key}.${type}`;
    if (form.has(name)) (values[key] ||= {})[type] = Number(text(form, name, 6));
  }
  const result = await adminCall<{ changed: number }>("studio/defaults", { values });
  if (!result.ok) return { error: studioError(result.error) };
  refresh();
  return { saved: true, message: result.data.changed ? `Saved ${result.data.changed} change(s). The next request uses them.` : "Nothing changed." };
}

/** One store's own limits: a number, or empty for its type's default. */
export async function saveStudioOverrides(kind: string, storeId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const store = { store_kind: storeKind(kind), store_id: id(storeId) };
  for (const key of STUDIO_LIMITS) {
    if (!form.has(key)) continue;
    const value = text(form, key, 6);
    const was = text(form, `${key}.was`, 6);
    if (value === was) continue;
    const result = await adminCall("studio/override", { ...store, limit_key: key, value: value === "" ? null : Number(value) });
    if (!result.ok) return { error: studioError(result.error) };
  }
  refresh();
  return { saved: true, message: "Saved. The next request uses these limits." };
}

/** Studio on/off and "always use the template" for one store, from the Studio page. */
export async function saveStudioSwitch(kind: string, storeId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  return studioDone("switch", { store_kind: storeKind(kind), store_id: id(storeId), studio_enabled: form.get("studio_enabled") === "on", studio_always_template: form.get("studio_always_template") === "on" }, "Saved.");
}

/** "Remove picture": out of the listings, the store sees a notice with the reason, the files are deleted. */
export async function removeStudioPicture(type: "job" | "ai", pictureId: string, _prev: AdminState, form: FormData): Promise<AdminState> {
  const result = await adminCall<{ products: number }>("studio/remove", { type: type === "ai" ? "ai" : "job", id: id(pictureId), reason: text(form, "reason", 300) });
  if (!result.ok) return { error: result.error === "reason_required" ? "sale_reason_required" : result.error };
  refresh();
  return { saved: true, message: result.data.products ? `Removed from ${result.data.products} listing(s); the store sees your reason.` : "Removed; the store sees your reason." };
}
