// Promo banner slides as the website uses them. Pure (server, browser and tests). The database's
// munshi_promo_live() already returns live slides only, with their links resolved; this checks every value again
// before it reaches a page, and decides the homepage layout.

export type SlotKey = "home_main" | "home_side_top" | "home_side_bottom" | "deals_main";
export type BgStyle = "green" | "deep_green" | "dark_gold" | "cream";

export type PromoSlide = {
  id: string;
  slot: SlotKey;
  intervalMs: number;
  mode: "designed" | "image";
  eyebrow: string | null;
  headline: string | null;
  subtitle: string | null;
  cta: string | null;
  bg: BgStyle;
  bgImage: string | null;
  textSide: "left" | "right";
  imageDesktop: string | null;
  imageMobile: string | null;
  alt: string;
  /** An internal path, a /go/ link, or null (not clickable). */
  href: string | null;
  /** A /go/ link: an outside website (opens normally; counted by the redirect, not by the page). */
  outbound: boolean;
  sponsored: boolean;
};

export type PromoSlots = Record<SlotKey, PromoSlide[]>;

const SLOTS: SlotKey[] = ["home_main", "home_side_top", "home_side_bottom", "deals_main"];
const BG: BgStyle[] = ["green", "deep_green", "dark_gold", "cream"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const emptySlots = (): PromoSlots => ({ home_main: [], home_side_top: [], home_side_bottom: [], deals_main: [] });

/** Munshi's own banner pictures only (the promo bucket on this site's Supabase project). */
export function promoPicture(value: unknown, supabaseUrl: string | undefined): string | null {
  if (typeof value !== "string" || !supabaseUrl) return null;
  let host: string;
  try {
    host = new URL(supabaseUrl).host;
  } catch {
    return null;
  }
  const escaped = host.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^https://${escaped}/storage/v1/object/public/promo/[a-z_]+-[0-9a-f-]{36}\\.webp$`).test(value) ? value : null;
}

/** A link a banner may use: an internal path (one leading "/", no scheme) or a /go/ link. */
export function promoHref(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2500) return null;
  if (!/^\/([^/\\\s][^\\\s]*)?$/.test(value)) return null;
  if (value.startsWith("/go/")) return /^\/go\/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value) ? value : null;
  return value.includes(":") ? null : value;
}

const text = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);

/**
 * Rows from munshi_promo_live() → slides by slot. A slide whose picture or link fails a check is left out, never
 * shown half-broken. `knownFamily` drops category links to a family the site no longer has.
 */
export function slidesFromRows(rows: unknown, supabaseUrl: string | undefined, knownFamily: (slug: string) => boolean): PromoSlots {
  const slots = emptySlots();
  if (!Array.isArray(rows)) return slots;
  for (const raw of rows.slice(0, 60)) {
    const r = raw as Record<string, unknown>;
    const slot = r.slot_key as SlotKey;
    if (typeof r.id !== "string" || !UUID.test(r.id) || !SLOTS.includes(slot)) continue;
    const mode = r.mode === "image" ? "image" : r.mode === "designed" ? "designed" : null;
    if (!mode) continue;
    const linkType = String(r.link_type || "none");
    const href = linkType === "none" ? null : promoHref(r.href);
    if (linkType !== "none" && !href) continue;
    if (linkType === "category" && href && !knownFamily(new URLSearchParams(href.split("?")[1] || "").get("family") || "")) continue;
    const imageDesktop = promoPicture(r.image_desktop_url, supabaseUrl);
    const headline = text(r.headline, 40);
    if (mode === "image" && !imageDesktop) continue;
    if (mode === "designed" && !headline) continue;
    const alt = text(r.alt_text, 160) || headline;
    if (!alt) continue;
    const interval = Number(r.interval_ms);
    slots[slot].push({
      id: r.id,
      slot,
      intervalMs: Number.isInteger(interval) && interval >= 3000 && interval <= 20000 ? interval : 6000,
      mode,
      eyebrow: mode === "designed" ? text(r.eyebrow, 24) : null,
      headline: mode === "designed" ? headline : null,
      subtitle: mode === "designed" ? text(r.subtitle, 70) : null,
      cta: mode === "designed" ? text(r.cta_label, 18) : null,
      bg: BG.includes(r.bg_style as BgStyle) ? (r.bg_style as BgStyle) : "green",
      bgImage: mode === "designed" ? promoPicture(r.bg_image_url, supabaseUrl) : null,
      textSide: r.text_side === "right" ? "right" : "left",
      imageDesktop: mode === "image" ? imageDesktop : null,
      imageMobile: mode === "image" ? promoPicture(r.image_mobile_url, supabaseUrl) : null,
      alt,
      href,
      outbound: Boolean(href?.startsWith("/go/")),
      sponsored: r.sponsored === true,
    });
  }
  return slots;
}

export type HomeLayout =
  | { show: false }
  | { show: true; main: PromoSlide[]; side: PromoSlide[][]; mainOnly: boolean; sideOnly: boolean; mobileSquare: boolean };

/**
 * Homepage layout: no live slides → hidden; no side slides → the main slot full width; one side slot → it takes
 * the full side height; no main slides → the side slots alone. Phones: the main slot is square when any of its
 * slides has a phone picture (others are cropped to the centre), otherwise 2:1.
 */
export function homeLayout(slots: PromoSlots): HomeLayout {
  const main = slots.home_main;
  const side = [slots.home_side_top, slots.home_side_bottom].filter((list) => list.length > 0);
  if (!main.length && !side.length) return { show: false };
  return { show: true, main, side, mainOnly: side.length === 0, sideOnly: main.length === 0, mobileSquare: main.some((s) => Boolean(s.imageMobile)) };
}
