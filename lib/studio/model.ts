// Munshi Studio on the seller dashboard. Types, words and the picture-layout arithmetic the browser
// preview uses. Pure (browser and server). The catalogue service checks every value again (backend
// shared/studio-ops.js), and Studio draws the real picture; "Check with Studio" shows any difference.

export const LIMIT_KEYS = ["studio_images", "bg_removals", "image_searches", "ai_generations"] as const;
export type LimitKey = (typeof LIMIT_KEYS)[number];
export const LIMIT_NAMES: Record<LimitKey, string> = {
  studio_images: "Studio pictures",
  bg_removals: "Background removals",
  image_searches: "Picture searches",
  ai_generations: "AI pictures",
};

export type UsageItem = { key: LimitKey; used: number; limit: number; source?: string };
export type HistoryDay = { day: string } & Record<LimitKey, number>;

export const POSITIONS = ["top-left", "top", "top-right", "centre", "bottom-left", "bottom", "bottom-right", "auto", "custom"] as const;
export type Position = (typeof POSITIONS)[number];
export const POSITION_NAMES: Record<Position, string> = {
  "top-left": "Top left", top: "Top", "top-right": "Top right", centre: "Centre", "bottom-left": "Bottom left", bottom: "Bottom",
  "bottom-right": "Bottom right", auto: "Automatic (an empty corner)", custom: "Where I drag it",
};
export const BACKGROUNDS = ["white", "color", "keep", "image", "cutout_color", "cutout_image", "generated"] as const;
export type BackgroundMode = (typeof BACKGROUNDS)[number];
export const BACKGROUND_NAMES: Record<BackgroundMode, string> = {
  white: "White", color: "A colour", keep: "The photo's own background", image: "My background picture",
  cutout_color: "Product cut out, on a colour", cutout_image: "Product cut out, on my background picture", generated: "Product cut out, on an AI scene",
};
export const CUTOUT_MODES: BackgroundMode[] = ["cutout_color", "cutout_image", "generated"];
export const FONTS = ["auto", "sans", "nastaliq", "naskh"] as const;
export const FONT_NAMES: Record<(typeof FONTS)[number], string> = { auto: "Automatic", sans: "Noto Sans", nastaliq: "Urdu (Nastaliq)", naskh: "Urdu (Naskh)" };
export const CANVASES = [
  { w: 1080, h: 1080, name: "Square 1080 × 1080" },
  { w: 1080, h: 1350, name: "Portrait 1080 × 1350" },
  { w: 1200, h: 900, name: "Landscape 1200 × 900" },
] as const;
export const MAX_TEXTS = 6;

export type StudioText = {
  content: string; position: Position; x?: number; y?: number; size: number; color: string;
  font: (typeof FONTS)[number]; bold: boolean; pill: { color: string; opacity: number } | null; margin_pct: number;
};
export type StudioOps = {
  canvas: { w: number; h: number; format: "webp" | "jpeg" | "png" };
  background: { mode: BackgroundMode; color: string; asset_id?: string | null; scene_prompt?: string };
  product: { scale: number; align: "centre" | "bottom"; shadow: boolean };
  logo: { asset_id: string; position: Position; x?: number; y?: number; size_pct: number; opacity: number; margin_pct: number } | null;
  texts: StudioText[];
  frame: { asset_id: string } | null;
};

/** Munshi's default ("Keep simple"): 1080 × 1080 WebP, white background, product centred, nothing added. */
export const DEFAULT_OPS: StudioOps = {
  canvas: { w: 1080, h: 1080, format: "webp" },
  background: { mode: "white", color: "#ffffff" },
  product: { scale: 0.8, align: "centre", shadow: false },
  logo: null, texts: [], frame: null,
};
export const newText = (content = "{store_name}"): StudioText => ({ content, position: "bottom", size: 48, color: "#111111", font: "auto", bold: false, pill: null, margin_pct: 3 });

export type StudioAsset = { id: string; kind: "logo" | "frame" | "background"; url: string | null; created_at: string };
export type TemplateVersion = { id: string; version: number; active: boolean; created_from: string; created_at: string };
export type BatchRow = { id: string; status: string; total: number; done: number; failed: number; created_at: string };
export type Sample = { product_id: string; name: string; url: string };

export type StudioOverview = {
  enabled: boolean; always_template: boolean;
  usage: { day: string | null; resets_at: string | null; items: UsageItem[] };
  history: HistoryDay[];
  template?: { id: string; version: number; settings: StudioOps } | null;
  versions?: TemplateVersion[]; assets?: StudioAsset[]; batches?: BatchRow[]; samples?: Sample[];
  /** The most pictures in one dashboard batch (an admin setting, 1 to 50). */
  max_pictures?: number;
};

export type BatchJob = {
  id: string; position: number; status: "queued" | "running" | "done" | "failed" | "cancelled"; step: string | null; error: string | null;
  warnings: string[]; source: string; format: string | null; product_id: string | null; product_picture: number | null;
  before_url: string | null; after_url: string | null;
  /** Munshi removed this picture (a complaint); it is no longer shown or usable. */
  removed?: boolean;
};
export type BatchView = { batch: BatchRow; jobs: BatchJob[] };

export type FoundPicture = { source: "found" | "generated"; path: string; url: string | null; title?: string; source_url?: string | null; credit?: string; license?: string };
export type RequestView = { id: string; kind: "search" | "generate" | "preview"; status: "queued" | "running" | "done" | "failed"; error: string | null;
  cursor?: number | null; pictures?: FoundPicture[]; url?: string | null; warnings?: string[] };
export type Queued = { allowed: boolean; reason: string | null; request_id?: string | null; batch_id?: string | null; used: number | null; limit: number | null; warn: boolean };

/** A picture chosen for a batch. */
export type BatchPicture =
  | { source: "upload"; path: string; preview: string; name: string }
  | { source: "found" | "generated"; path: string; preview: string; name: string }
  | { source: "product"; product_id: string; index: number; preview: string; name: string };

export const DASHBOARD_MAX = 50; // the most an admin can allow; the service sends the store's own maximum
export const UPLOAD_SIDE = 2048; // photos are made at most this size in the browser before upload
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

export const STUDIO_TEXT = {
  title: "Studio",
  intro: "Make clean, matching pictures for your listings: Munshi straightens and sizes each photo, can remove its background, and adds your logo, text and frame.",
  off: "Studio isn't switched on for your store yet. Picture search and AI pictures below work for every store.",
  resets: (at: string | null) => `Limits reset at midnight Pakistan time${at ? ` (${new Date(at).toLocaleString("en-PK", { timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit", day: "numeric", month: "short" })})` : ""}.`,
  responsible: "You're responsible for the pictures you publish, including pictures Munshi finds online.",
  found: "Found online: check it is your exact product and that you may use it.",
  generated: "AI-made picture: not a photo of your actual product. Use it only if it fairly shows what you sell.",
  browserNote: "This preview is drawn by your browser. Studio's own picture can differ slightly (fonts, background removal, automatic places): use \"Check with Studio\" to see it exactly.",
  mart: "Munshi Mart pictures never show phone numbers or links; buyers reach you through Munshi.",
};

export const STEP_NAMES: Record<string, string> = { start: "Starting", cutout: "Removing background", scene: "Making the AI scene", render: "Drawing", done: "Done", failed: "Failed", cancelled: "Cancelled" };

/** Studio's warnings in plain words. */
export const WARNING_TEXT: Record<string, string> = {
  template_default: "No template saved yet: Munshi's simple layout was used.",
  background_kept: "The background couldn't be removed, so the photo's own background was kept.",
  cutout_unclear: "The product's outline wasn't clear, so the background was kept.",
  cutout_failed: "The background couldn't be removed from this photo.",
  cutout_unavailable: "Background removal is busy; the background was kept.",
  cutout_limit: "Today's background-removal limit is used up; the background was kept.",
  cutout_off: "Background removal needs Studio on.",
  scene_limit: "Today's AI picture limit is used up; a plain background was used.",
  scene_failed: "The AI scene couldn't be made; a plain background was used.",
  scene_unavailable: "AI scenes aren't available right now; a plain background was used.",
  scene_skipped: "The AI scene was skipped.",
  background_skipped: "Your background picture couldn't be used.",
  logo_skipped: "The logo couldn't be added.",
  logo_on_product: "There was no empty corner for the logo, so it touches the product.",
  frame_skipped: "The frame couldn't be added.",
  contact_removed: "Text with a phone number or link was left out (Munshi Mart pictures never show contact details).",
  phone_hidden: "{phone} was left out (Munshi Mart pictures never show phone numbers).",
  sample_neutral: "Shown on Munshi's sample picture.",
};
export const warningText = (code: string) => WARNING_TEXT[code] || (/^text_\d+_(skipped|on_product)$/.test(code)
  ? `Text ${code.split("_")[1]} ${code.endsWith("skipped") ? "couldn't be added" : "touches the product (no empty space)"}.` : code.replace(/_/g, " "));

export const STUDIO_ERRORS: Record<string, string> = {
  studio_off: "Studio isn't switched on for your store.",
  studio_storage_full: "Studio's storage is full for today. Please try again tomorrow.",
  limit: "Today's limit is used up. It resets at midnight. Your pictures can still be listed as they are.",
  global: "Studio is very busy today. Please try again tomorrow.",
  busy: "Studio is still working on your last requests. Please wait a moment.",
  contact_details_template: "Munshi Mart pictures can't show phone numbers, links or {phone}. Remove them from the text.",
  invalid_template: "These settings couldn't be saved. Please check them.",
  invalid_template_asset: "Choose one of your own logos, frames or background pictures.",
  invalid_query: "Type at least two letters.",
  too_many_pictures: "That is more pictures than one batch takes. Remove some and try again.",
  too_many_photos: "This product already has the most pictures it can have. Replace one instead.",
  unavailable: "Studio is busy, try again shortly.",
  bad_request: "That picture couldn't be used.",
  bad_picture: "That picture couldn't be read.",
  not_found: "Not found. It may have been removed.",
  timeout: "Studio is taking longer than usual. Your request is still queued: check again shortly.",
};

/** Where an element sits (CSS, in % of the picture), as Studio places it: the same rules as studio/pipeline.js. */
export function anchorStyle(spec: { position: Position; x?: number; y?: number }, marginPct: number, aspect: number): Record<string, string> {
  const mx = `${marginPct}%`; const my = `${marginPct * aspect}%`; // margins are a share of the width, as in Studio
  switch (spec.position) {
    case "top-left": return { left: mx, top: my };
    case "top-right": case "auto": return { right: mx, top: my };
    case "bottom-left": return { left: mx, bottom: my };
    case "bottom-right": return { right: mx, bottom: my };
    case "top": return { left: "50%", top: my, transform: "translateX(-50%)" };
    case "bottom": return { left: "50%", bottom: my, transform: "translateX(-50%)" };
    case "custom": return { left: `${spec.x ?? 50}%`, top: `${spec.y ?? 50}%`, transform: "translate(-50%, -50%)" };
    default: return { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  }
}

/** The product's box in the picture (% of width and height) for a cut-out background, as Studio places it. */
export function productBox(ops: StudioOps, photo: { width: number; height: number } | null) {
  const { w: W, h: H } = ops.canvas;
  const cut = CUTOUT_MODES.includes(ops.background.mode);
  const boxW = cut ? W * ops.product.scale : W; const boxH = cut ? H * ops.product.scale : H;
  const ratio = photo && photo.width > 0 && photo.height > 0 ? photo.width / photo.height : 1;
  const w = Math.min(boxW, boxH * ratio); const h = w / ratio;
  const left = (W - w) / 2;
  const top = cut && ops.product.align === "bottom" ? H - h - H * (1 - ops.product.scale) * 0.35 : (H - h) / 2;
  return { left: (left / W) * 100, top: (top / H) * 100, width: (w / W) * 100, height: (h / H) * 100 };
}

const clampNumber = (n: unknown, min: number, max: number, fallback: number) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
};
const hex = (v: unknown, fallback: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback);

/** A complete, sane copy of settings from the service (or anything else): the editor never sees a gap. */
export function completeOps(input: unknown): StudioOps {
  const o = (input && typeof input === "object" ? input : {}) as Partial<StudioOps>;
  const pos = (p: unknown, fallback: Position): Position => (POSITIONS as readonly string[]).includes(String(p)) ? (p as Position) : fallback;
  const mode = (BACKGROUNDS as readonly string[]).includes(String(o.background?.mode)) ? (o.background!.mode as BackgroundMode) : "white";
  return {
    canvas: { w: Math.round(clampNumber(o.canvas?.w, 320, 2048, 1080)), h: Math.round(clampNumber(o.canvas?.h, 320, 2048, 1080)), format: (["webp", "jpeg", "png"] as const).find((f) => f === o.canvas?.format) || "webp" },
    background: { mode, color: hex(o.background?.color, "#ffffff"), asset_id: o.background?.asset_id || null, ...(mode === "generated" ? { scene_prompt: String(o.background?.scene_prompt || "") } : {}) },
    product: { scale: clampNumber(o.product?.scale, 0.3, 0.95, 0.8), align: o.product?.align === "bottom" ? "bottom" : "centre", shadow: o.product?.shadow === true },
    logo: o.logo?.asset_id ? { asset_id: o.logo.asset_id, position: pos(o.logo.position, "top-right"), x: o.logo.x, y: o.logo.y,
      size_pct: clampNumber(o.logo.size_pct, 5, 60, 18), opacity: clampNumber(o.logo.opacity, 0.1, 1, 1), margin_pct: clampNumber(o.logo.margin_pct, 0, 20, 3) } : null,
    texts: (Array.isArray(o.texts) ? o.texts : []).slice(0, MAX_TEXTS).map((t) => ({
      content: String(t?.content || "").slice(0, 120), position: pos(t?.position, "bottom"), x: t?.x, y: t?.y, size: Math.round(clampNumber(t?.size, 12, 200, 48)),
      color: hex(t?.color, "#111111"), font: (FONTS as readonly string[]).includes(String(t?.font)) ? t.font : "auto", bold: t?.bold === true,
      pill: t?.pill ? { color: hex(t.pill.color, "#ffffff"), opacity: clampNumber(t.pill.opacity, 0, 1, 0.85) } : null, margin_pct: clampNumber(t?.margin_pct, 0, 20, 3),
    })),
    frame: o.frame?.asset_id ? { asset_id: o.frame.asset_id } : null,
  };
}

/** Settings as sent to the service: only what Studio reads. */
export function opsForService(ops: StudioOps) {
  const place = (p: { position: Position; x?: number; y?: number }) => (p.position === "custom" ? { position: p.position, x: Math.round((p.x ?? 50) * 10) / 10, y: Math.round((p.y ?? 50) * 10) / 10 } : { position: p.position });
  return {
    canvas: ops.canvas,
    background: { mode: ops.background.mode, color: ops.background.color,
      ...(["image", "cutout_image"].includes(ops.background.mode) && ops.background.asset_id ? { asset_id: ops.background.asset_id } : {}),
      ...(ops.background.mode === "generated" ? { scene_prompt: (ops.background.scene_prompt || "").slice(0, 200) } : {}) },
    product: ops.product,
    ...(ops.logo ? { logo: { asset_id: ops.logo.asset_id, ...place(ops.logo), size_pct: ops.logo.size_pct, opacity: ops.logo.opacity, margin_pct: ops.logo.margin_pct } } : {}),
    texts: ops.texts.filter((t) => t.content.trim()).map((t) => ({ content: t.content, ...place(t), size: t.size, color: t.color, font: t.font, bold: t.bold,
      ...(t.pill ? { pill: t.pill } : {}), margin_pct: t.margin_pct })),
    ...(ops.frame ? { frame: ops.frame } : {}),
  };
}

/** One line describing settings ("White background · logo top right · 1 text"). */
export function opsSummary(ops: StudioOps): string {
  const parts = [BACKGROUND_NAMES[ops.background.mode]];
  if (ops.logo) parts.push(`logo ${POSITION_NAMES[ops.logo.position].toLowerCase()}`);
  if (ops.texts.length) parts.push(`${ops.texts.length} text${ops.texts.length > 1 ? "s" : ""}`);
  if (ops.frame) parts.push("frame");
  parts.push(`${ops.canvas.w} × ${ops.canvas.h}`);
  return parts.join(" · ");
}
