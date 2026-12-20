"use server";
// Homepage banner Server Actions. The catalogue service checks the admin role and every value
// (links, pictures, lengths, dates) and writes the audit log; after a change the homepage's cached slides are
// refreshed at once (cache tag "promo").
import { refresh, updateTag } from "next/cache";
import { adminCall } from "../../lib/admin/api";
import { PROMO_TAG } from "../../lib/promo";

export type BannerResult = { ok: true; id?: string } | { ok: false; error: string };
export type Target = { id: string; label: string; detail: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLOTS = ["home_main", "home_side_top", "home_side_bottom", "deals_main"];

async function change(path: string, payload: Record<string, unknown>): Promise<BannerResult> {
  const result = await adminCall<{ id?: string }>(path, payload);
  if (!result.ok) return { ok: false, error: result.error };
  updateTag(PROMO_TAG);
  refresh();
  return { ok: true, id: result.data?.id };
}

export async function saveSlot(key: string, enabled: boolean, intervalSeconds: number | null): Promise<BannerResult> {
  if (!SLOTS.includes(key)) return { ok: false, error: "invalid_request" };
  const interval = intervalSeconds === null ? null : Math.round(intervalSeconds * 1000);
  return change("promo/slot", { key, enabled: Boolean(enabled), interval_ms: interval });
}

export type SlideInput = {
  id?: string | null;
  slot_key: string;
  mode: "designed" | "image";
  title_internal: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  cta_label: string;
  bg_style: string;
  bg_image_url: string | null;
  text_side: string;
  image_desktop_url: string | null;
  image_mobile_url: string | null;
  alt_text: string;
  link_type: string;
  link_target: string;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
  sponsored: boolean;
};

const str = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
const url = (value: unknown) => (typeof value === "string" && value.length <= 500 ? value : null);
const iso = (value: unknown) => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null);

export async function saveSlide(input: SlideInput): Promise<BannerResult> {
  return change("promo/slide", {
    id: typeof input.id === "string" && UUID.test(input.id) ? input.id : undefined,
    slot_key: str(input.slot_key, 40),
    mode: input.mode === "image" ? "image" : "designed",
    title_internal: str(input.title_internal, 100),
    eyebrow: str(input.eyebrow, 40),
    headline: str(input.headline, 60),
    subtitle: str(input.subtitle, 100),
    cta_label: str(input.cta_label, 40),
    bg_style: str(input.bg_style, 20),
    bg_image_url: url(input.bg_image_url),
    text_side: input.text_side === "right" ? "right" : "left",
    image_desktop_url: url(input.image_desktop_url),
    image_mobile_url: url(input.image_mobile_url),
    alt_text: str(input.alt_text, 200),
    link_type: str(input.link_type, 20),
    link_target: str(input.link_target, 600),
    starts_at: iso(input.starts_at),
    ends_at: iso(input.ends_at),
    active: input.active !== false,
    sponsored: input.sponsored === true,
  });
}

export async function slideAction(id: string, action: "activate" | "deactivate" | "duplicate" | "delete"): Promise<BannerResult> {
  if (!UUID.test(id) || !["activate", "deactivate", "duplicate", "delete"].includes(action)) return { ok: false, error: "invalid_request" };
  return change("promo/slide-action", { id, action });
}

export async function reorderSlides(slot: string, ids: string[]): Promise<BannerResult> {
  if (!SLOTS.includes(slot) || !Array.isArray(ids) || ids.length > 50 || !ids.every((id) => UUID.test(id))) return { ok: false, error: "invalid_request" };
  return change("promo/reorder", { slot_key: slot, ids });
}

/** The link picker's search list (stores, products, Konnect websites). */
export async function searchTargets(type: string, q: string): Promise<{ ok: true; results: Target[] } | { ok: false; error: string }> {
  if (!["store", "product", "konnect_store"].includes(type)) return { ok: false, error: "invalid_request" };
  const result = await adminCall<{ results: Target[] }>("promo/targets", { type, q: str(q, 60) });
  return result.ok ? { ok: true, results: result.data.results } : { ok: false, error: result.error };
}
