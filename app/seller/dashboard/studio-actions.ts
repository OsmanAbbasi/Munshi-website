"use server";
// The Studio page's Server Actions. Each call carries the signed-in store's token; the catalogue service
// finds the store and limits everything to it (its own batches, pictures, templates and files), and chooses every
// storage path. Values from the browser are only shaped here, never trusted.
import { refresh } from "next/cache";
import { dashboardCall, type Product } from "../../../lib/seller/api";
import { DASHBOARD_MAX, type BatchView, type Queued, type RequestView, type StudioOps } from "../../../lib/studio/model";
import { opsForService } from "../../../lib/studio/model";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OWN_FILE = /^seller\/[0-9a-f-]{36}\/(in|found)\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
const GENERATED = /^product-images\/generated\/[0-9a-f-]{36}\.jpg$/;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

type PictureInput = { source: string; path?: string; product_id?: string; index?: number };
function picture(p: PictureInput) {
  if ((p.source === "upload" || p.source === "found") && typeof p.path === "string" && OWN_FILE.test(p.path)) return { source: p.source, path: p.path };
  if (p.source === "generated" && typeof p.path === "string" && GENERATED.test(p.path)) return { source: p.source, path: p.path };
  if (p.source === "product" && typeof p.product_id === "string" && UUID.test(p.product_id)) return { source: p.source, product_id: p.product_id, index: Number.isInteger(p.index) ? p.index : 0 };
  return null;
}

/** One-time links into the store's own upload folder (at most 10 per call; the page asks in groups). */
export async function studioUploadsStart(items: { type: string; size: number }[]): Promise<Result<{ uploads: { path: string; token: string }[] }>> {
  const list = (Array.isArray(items) ? items : []).slice(0, 10);
  if (!list.length || !list.every((i) => TYPES.has(i.type) && Number.isInteger(i.size) && i.size > 0)) return { ok: false, error: "invalid_photo_type" };
  const result = await dashboardCall<{ bucket: string; uploads: { path: string; token: string }[] }>("seller/studio/uploads/start", { items: list.map((i) => ({ content_type: i.type, bytes: i.size })) });
  if (!result.ok) return result;
  if (result.data.bucket !== "studio-files" || !result.data.uploads.every((u) => OWN_FILE.test(u.path) && typeof u.token === "string")) return { ok: false, error: "unavailable" };
  return { ok: true, data: { uploads: result.data.uploads } };
}

export async function studioBatchCreate(input: { pictures: PictureInput[]; mode: string; custom_ops?: StudioOps | null }): Promise<Result<Queued>> {
  const pictures = (Array.isArray(input.pictures) ? input.pictures : []).slice(0, DASHBOARD_MAX).map(picture);
  if (!pictures.length || pictures.some((p) => !p)) return { ok: false, error: "invalid_request" };
  const mode = ["template", "simple", "custom"].includes(input.mode) ? input.mode : "simple";
  const result = await dashboardCall<Queued>("seller/studio/batches/create", { pictures, mode, ...(mode === "custom" && input.custom_ops ? { custom_ops: opsForService(input.custom_ops) } : {}) });
  if (result.ok && result.data.allowed) refresh();
  return result;
}

export async function studioBatch(batchId: string): Promise<Result<BatchView>> {
  if (!UUID.test(batchId)) return { ok: false, error: "not_found" };
  return dashboardCall<BatchView>("seller/studio/batches/get", { batch_id: batchId });
}

export async function studioCancel(batchId: string): Promise<Result<{ cancelled: number }>> {
  if (!UUID.test(batchId)) return { ok: false, error: "not_found" };
  return dashboardCall<{ cancelled: number }>("seller/studio/batches/cancel", { batch_id: batchId });
}

export async function studioTemplateSave(settings: StudioOps): Promise<Result<{ id: string; version: number }>> {
  const result = await dashboardCall<{ id: string; version: number }>("seller/studio/template/save", { settings: opsForService(settings) });
  if (result.ok) refresh();
  return result;
}

export async function studioTemplateRestore(versionId: string): Promise<Result<{ id: string; version: number; settings: StudioOps }>> {
  if (!UUID.test(versionId)) return { ok: false, error: "not_found" };
  const result = await dashboardCall<{ id: string; version: number; settings: StudioOps }>("seller/studio/template/restore", { version_id: versionId });
  if (result.ok) refresh();
  return result;
}

export async function studioTemplateGet(versionId: string): Promise<Result<{ id: string; version: number; settings: StudioOps }>> {
  if (!UUID.test(versionId)) return { ok: false, error: "not_found" };
  return dashboardCall("seller/studio/template/get", { version_id: versionId });
}

/** A finished M0 upload (purpose studio_logo, studio_frame or studio_background) becomes one of the store's Studio pictures. */
export async function studioAssetAdd(uploadId: string): Promise<Result<{ id: string; kind: string; url: string }>> {
  if (!UUID.test(uploadId)) return { ok: false, error: "not_found" };
  return dashboardCall("seller/studio/assets/add", { upload_id: uploadId });
}

export async function studioSearch(query: string, cursor = 0): Promise<Result<Queued>> {
  return dashboardCall<Queued>("seller/studio/search", { query: String(query || "").slice(0, 160), cursor: Number.isInteger(cursor) && cursor >= 0 && cursor < 10 ? cursor : 0 });
}

export async function studioGenerate(productName: string): Promise<Result<Queued>> {
  return dashboardCall<Queued>("seller/studio/generate", { product_name: String(productName || "").slice(0, 160) });
}

export async function studioPreview(settings: StudioOps, sample: PictureInput | null): Promise<Result<Queued>> {
  const chosen = sample ? picture(sample) : null;
  return dashboardCall<Queued>("seller/studio/preview", { settings: opsForService(settings), ...(chosen && chosen.source !== "generated" ? { sample: chosen } : {}) });
}

export async function studioRequest(requestId: string): Promise<Result<RequestView>> {
  if (!UUID.test(requestId)) return { ok: false, error: "not_found" };
  return dashboardCall<RequestView>("seller/studio/requests/get", { request_id: requestId });
}

/** Puts a picture into one of the store's products: first, or in place of picture `place` (0-based). */
export async function studioUse(input: { job_id?: string; path?: string; product_id: string; place: "first" | number }): Promise<Result<{ image_urls: string[] }>> {
  if (!UUID.test(input.product_id)) return { ok: false, error: "not_found" };
  const place = input.place === "first" ? "first" : Number.isInteger(input.place) ? input.place : null;
  if (place === null) return { ok: false, error: "invalid_request" };
  const source = input.job_id && UUID.test(input.job_id) ? { job_id: input.job_id }
    : typeof input.path === "string" && (OWN_FILE.test(input.path) || GENERATED.test(input.path)) ? { path: input.path } : null;
  if (!source) return { ok: false, error: "not_found" };
  return dashboardCall("seller/studio/use", { ...source, product_id: input.product_id, place });
}

export async function studioRestore(): Promise<Result<{ restored: number }>> {
  const result = await dashboardCall<{ restored: number }>("seller/studio/restore");
  if (result.ok) refresh();
  return result;
}

/** The store's products (with their pictures) for choosing pictures or where a picture goes. */
export async function studioProducts(query = "", page = 1): Promise<Result<{ products: Pick<Product, "id" | "product_name" | "image_urls" | "status">[]; total: number }>> {
  const result = await dashboardCall<{ products: Product[]; total: number }>("seller/products/list", { query: String(query || "").slice(0, 80), page: Number.isInteger(page) && page > 0 ? page : 1 });
  if (!result.ok) return result;
  return { ok: true, data: { total: result.data.total, products: result.data.products.map((p) => ({ id: p.id, product_name: p.product_name, image_urls: p.image_urls, status: p.status })) } };
}
