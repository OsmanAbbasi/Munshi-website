// The shapes the catalogue service returns for the Studio admin screens, and their
// labels. The catalogue service checks the admin role, validates every value and writes the audit log on every call.
import type { SearchBudget } from "../../app/components/admin/SearchBudgetCard";

export const STUDIO_LIMIT_KEYS = ["studio_images", "bg_removals", "image_searches", "ai_generations"] as const;
export const STORE_TYPES = ["mart_normal", "mart_verified", "mart_protected", "website"] as const;
export type LimitKey = (typeof STUDIO_LIMIT_KEYS)[number];
export type StoreType = (typeof STORE_TYPES)[number];

export const LIMIT_LABELS: Record<string, string> = {
  studio_images: "Studio pictures",
  bg_removals: "Background removals",
  image_searches: "Picture searches",
  ai_generations: "AI pictures",
};
export const STORE_TYPE_LABELS: Record<string, string> = {
  mart_normal: "Mart store",
  mart_verified: "Verified",
  mart_protected: "Protected",
  website: "Website store",
};

/** The settings on the Studio page, with their allowed range and a plain explanation. */
export const STUDIO_SETTINGS: { key: string; label: string; min?: number; max?: number; boolean?: true; help: string }[] = [
  { key: "serper_credit_floor", label: "Serper credits kept back", min: 0, max: 100000, help: "Below this, stores stop using Serper; the rest is kept for admin tests." },
  { key: "serpapi_monthly_cap", label: "SerpApi searches a month", min: 0, max: 100000, help: "The free plan gives 250." },
  { key: "searxng_enabled", label: "Use SearXNG", boolean: true, help: "Munshi's own search, tried before the paid services." },
  { key: "ai_generation_daily_global", label: "AI pictures a day, all stores", min: 0, max: 2000, help: "Cloudflare's free 10,000 Neurons is about 250 pictures." },
  { key: "studio_jobs_daily_global", label: "Studio pictures a day, all stores", min: 0, max: 100000, help: "One picture at a time on a 1 GB host." },
  { key: "studio_batch_max_whatsapp", label: "Most pictures per WhatsApp batch", min: 1, max: 20, help: "1 to 20." },
  { key: "studio_batch_max_dashboard", label: "Most pictures per dashboard batch", min: 1, max: 50, help: "1 to 50." },
  { key: "studio_temp_link_days", label: "HD download link lasts (days)", min: 1, max: 7, help: "The WhatsApp “Send HD” link. Files are deleted after 7 days anyway." },
];

export type ServiceHealth = { ok?: boolean; model?: string; rss_mb?: number; done?: number; failed?: number; average_ms?: number; updated_at?: string };

export type StudioAdminOverview = {
  day: string;
  jobs: { done: number; failed: number; cancelled: number; waiting: number; whatsapp: number; dashboard: number; average_ms: number | null };
  requests: Record<string, { total: number; failed: number } | undefined>;
  usage: Record<string, number | undefined>;
  global: { studio_images: number; studio_jobs_daily_global: number };
  services: Record<string, ServiceHealth | undefined>;
  files_bytes: number;
  stores: { sellers: number; websites: number };
  settings: Record<string, number | boolean>;
  defaults: Record<string, Record<string, number> | undefined>;
};

export type StudioStoreItem = { key: string; used: number; limit: number; source: "override" | "default" };
export type StudioStore = {
  kind: "seller" | "integration"; id: string; name: string; status: string;
  enabled: boolean; always_template: boolean; types: string[]; items: StudioStoreItem[];
};

export type StudioAdminData = { studio: StudioAdminOverview; search: SearchBudget | null; stores: StudioStore[] };

export const GALLERY_SOURCES: Record<string, string> = {
  all: "All",
  seller: "Store's own photo",
  found: "Picture search",
  existing_product: "Listed product picture",
  generated: "Made from an AI picture",
  ai: "AI pictures",
};
export type GalleryItem = {
  type: "job" | "ai"; id: string; at: string; store_kind: "seller" | "integration" | null; store_id: string | null; store_name: string | null;
  source: string; channel: "whatsapp" | "dashboard" | null; product_name: string | null; url: string | null;
};
export type GalleryData = { items: GalleryItem[]; next: string | null };

const MB = 1024 * 1024;
export const megabytes = (bytes: number | null | undefined) => `${((bytes || 0) / MB).toLocaleString("en-US", { maximumFractionDigits: 1 })} MB`;
export const seconds = (ms: number | null | undefined) => (ms ? `${(ms / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })} s` : "—");
/** A service report older than 3 minutes means the service (or Studio, which writes both) has stopped. */
export const STALE_MS = 3 * 60_000;
export const reportAge = (at: string | undefined, now = Date.now()) => (at ? Math.max(0, now - Date.parse(at)) : null);
