"use server";
// Seller dashboard Server Actions. Each one sends the signed-in
// seller's token to the catalogue service, which checks the account, the store's
// ownership and the shared product rules again on every write.
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { dashboardCall } from "../../../lib/seller/api";
import { processPhoto } from "../../../lib/seller/images";
import { fileProblem } from "../../../lib/seller/photo-rules";

export type FormState = { error?: string; saved?: boolean };

const field = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

const PRODUCT_FIELDS = ["product_name", "retail_price", "wholesale_price", "quantity", "description", "brand", "category", "color", "condition"] as const;

function imagesFrom(form: FormData): string[] | null {
  try {
    const value = JSON.parse(field(form, "images") || "[]");
    return Array.isArray(value) && value.every((url) => typeof url === "string") ? value.slice(0, 20) : null;
  } catch {
    return null;
  }
}

export async function saveProduct(_prev: FormState, form: FormData): Promise<FormState> {
  const productId = field(form, "product_id");
  const images = imagesFrom(form);
  if (!images) return { error: "invalid_product_photos" };
  const fields: Record<string, string> = {};
  for (const name of PRODUCT_FIELDS) fields[name] = field(form, name).slice(0, 3200);
  if (productId) {
    const result = await dashboardCall("seller/products/update", { product_id: productId, fields, image_urls: images });
    if (!result.ok) return { error: result.error };
    refresh();
    return { saved: true };
  }
  // Optional fields left blank are simply not sent for a new product.
  for (const name of ["wholesale_price", "brand", "color", "condition"]) if (!fields[name].trim()) delete fields[name];
  const result = await dashboardCall<{ product_id: string }>("seller/products/create", { fields, image_urls: images, publish: field(form, "publish") !== "no" });
  if (!result.ok) return { error: result.error };
  redirect(`/seller/dashboard/products/${result.data.product_id}?created=1`);
}

// The previous form state is not needed; useActionState passes it first.
export async function setProductStatus(productId: string, status: "active" | "inactive"): Promise<FormState> {
  const result = await dashboardCall("seller/products/status", { product_id: productId, status });
  if (!result.ok) return { error: result.error };
  // Show the new status (and the delete button for unpublished products) at once.
  refresh();
  return { saved: true };
}

/**
 * Permanently delete an unpublished product. One with orders is
 * kept privately for the order records, without photos, and cannot be restored.
 */
export async function deleteProduct(productId: string): Promise<FormState> {
  const result = await dashboardCall<{ kept_for_orders?: boolean }>("seller/products/delete", { product_id: productId });
  if (!result.ok) return { error: result.error };
  redirect(`/seller/dashboard/products?status=inactive&deleted=${result.data.kept_for_orders ? "kept" : "1"}`);
}

/** A store confirms, cancels, ships or delivers its own order. */
export async function sellerOrderAction(orderId: string, action: "confirm" | "cancel" | "ship" | "deliver", _prev: FormState, form: FormData): Promise<FormState> {
  const fee = field(form, "delivery_fee").trim();
  const result = await dashboardCall("seller/orders/action", {
    order_id: orderId,
    action,
    ...(action === "confirm" && fee ? { delivery_fee: fee } : {}),
    ...(action === "cancel" ? { reason: field(form, "reason").slice(0, 300) } : {}),
    // A courier and tracking number, or self delivery (none sent: a shipped order keeps its tracking).
    ...((action === "ship" || action === "deliver") && field(form, "method") ? {
      method: field(form, "method"),
      courier: field(form, "courier_choice") === "other" ? field(form, "courier_other").slice(0, 40) : field(form, "courier_choice").slice(0, 40),
      tracking: field(form, "tracking").slice(0, 40),
    } : {}),
  });
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true };
}

/** Add or change a payment method, or switch cash on delivery. */
export async function savePaymentMethod(_prev: FormState, form: FormData): Promise<FormState> {
  const kind = field(form, "kind");
  const method = kind === "cod"
    ? { kind, enabled: field(form, "enabled") === "on" }
    : { id: field(form, "id") || undefined, kind, account_title: field(form, "account_title").slice(0, 80), account_number_or_iban: field(form, "account_number").slice(0, 40),
        bank_name: field(form, "bank_name").slice(0, 80), instructions: field(form, "instructions").slice(0, 300), enabled: field(form, "enabled") !== "off" };
  const result = await dashboardCall("seller/payments/save", { method });
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true };
}

export async function deletePaymentMethod(id: string): Promise<FormState> {
  const result = await dashboardCall("seller/payments/delete", { id });
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true };
}

/** Mark an order paid, or ask the buyer for new proof. */
export async function sellerPaymentAction(orderId: string, action: "mark_paid" | "request_new_proof", _prev: FormState, form: FormData): Promise<FormState> {
  const result = await dashboardCall("seller/orders/payment", { order_id: orderId, action, ...(action === "request_new_proof" ? { reason: field(form, "reason").slice(0, 300) } : {}) });
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true };
}

export async function saveProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const result = await dashboardCall("seller/profile/update", {
    store_name: field(form, "store_name"),
    city: field(form, "city"),
    primary_category: field(form, "primary_category"),
    pickup_address: field(form, "pickup_address"),
    avatar_url: field(form, "avatar_url") || null,
    // The cover (empty removes it).
    ...(form.has("cover_url") ? { cover_url: field(form, "cover_url") || null } : {}),
  });
  return result.ok ? { saved: true } : { error: result.error };
}

/** Close a notice from Munshi (only the store's own; the service checks). */
export async function dismissNotice(noticeId: string): Promise<FormState> {
  if (!/^[0-9a-f-]{36}$/.test(noticeId)) return { error: "not_found" };
  const result = await dashboardCall("seller/notices/dismiss", { notice_id: noticeId });
  return result.ok ? { saved: true } : { error: result.error };
}

export async function saveFaq(_prev: FormState, form: FormData): Promise<FormState> {
  const qa = [];
  for (let i = 0; i < 20; i++) qa.push({ q: field(form, `q${i}`), a: field(form, `a${i}`) });
  const result = await dashboardCall("seller/faq/save", {
    delivery_areas: field(form, "delivery_areas"),
    delivery_time: field(form, "delivery_time"),
    return_policy: field(form, "return_policy"),
    warranty: field(form, "warranty"),
    qa,
    // Change-of-mind returns, the store's own choice (shown with its returns policy).
    change_of_mind_returns: field(form, "change_of_mind_returns") === "on",
  });
  return result.ok ? { saved: true } : { error: result.error };
}

export async function skipChecklistItem(item: string, skipped: boolean) {
  await dashboardCall("seller/setup-skip", { item, skipped });
  redirect("/seller/dashboard");
}

export type UploadTicket = { ok: true; upload_id: string; bucket: string; path: string; token: string } | { ok: false; error: string };

/** Step 1: a one-time link to the private staging bucket. */
export async function startPhotoUpload(kind: "product" | "avatar", type: string, size: number): Promise<UploadTicket> {
  const problem = fileProblem({ type, size });
  if (problem) return { ok: false, error: problem };
  const result = await dashboardCall<{ upload_id: string; bucket: string; path: string; token: string }>("seller/uploads/start", { kind, content_type: type, bytes: size });
  return result.ok ? { ok: true, ...result.data } : { ok: false, error: result.error };
}

/** Steps 2-3: decode and re-encode on this server, then publish the checked WebP. */
export async function finishPhotoUpload(uploadId: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const transfer = await dashboardCall<{ kind: "product" | "avatar"; source_url: string; target_url: string }>("seller/uploads/transfer", { upload_id: uploadId });
  if (!transfer.ok) return { ok: false, error: transfer.error };
  try {
    await processPhoto(transfer.data.source_url, transfer.data.target_url, transfer.data.kind);
  } catch (error) {
    return { ok: false, error: error instanceof Error && /^[a-z_]+$/.test(error.message) ? error.message : "photo_unreadable" };
  }
  const commit = await dashboardCall<{ url: string }>("seller/uploads/commit", { upload_id: uploadId });
  return commit.ok ? { ok: true, url: commit.data.url } : { ok: false, error: commit.error };
}

export type AnswerState = { error?: string; sent?: boolean; delivered?: boolean; warned?: boolean };

/** Answer a buyer's question. The service hides contact details before the buyer sees it. */
export async function answerQuestion(inquiryId: string, _prev: AnswerState, form: FormData): Promise<AnswerState> {
  const text = field(form, "text").slice(0, 1000).trim();
  if (!text) return { error: "invalid_question" };
  const result = await dashboardCall<{ ok: true; delivered: boolean; warned: boolean }>("seller/inquiries/reply", { inquiry_id: inquiryId, text });
  if (!result.ok) return { error: result.error };
  refresh();
  return { sent: true, delivered: result.data.delivered, warned: result.data.warned };
}

export async function closeStoreQuestion(inquiryId: string): Promise<AnswerState> {
  const result = await dashboardCall("seller/inquiries/close", { inquiry_id: inquiryId });
  if (!result.ok) return { error: result.error };
  refresh();
  return { sent: true };
}

/** Ask for the identity check with business details only (no document); Munshi then calls on WhatsApp video. */
export async function requestVerification(_prev: FormState, form: FormData): Promise<FormState> {
  const result = await dashboardCall("seller/verification/request", {
    business_name: field(form, "business_name").slice(0, 120), business_type: field(form, "business_type").slice(0, 20),
    city: field(form, "city").slice(0, 80), address: field(form, "address").slice(0, 300),
    description: field(form, "description").slice(0, 1000), call_time: field(form, "call_time").slice(0, 120),
  });
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true };
}

/** Where Munshi pays the store (sealed by the catalogue service). */
export async function saveProtectedPayout(_prev: FormState, form: FormData): Promise<FormState> {
  const result = await dashboardCall("seller/protected/payout", {
    account_title: field(form, "account_title").slice(0, 80), bank_name: field(form, "bank_name").slice(0, 80), account_number: field(form, "account_number").slice(0, 40),
  });
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true };
}

/** Munshi Protected on (with the current terms accepted) or off. */
export async function setProtected(_prev: FormState, form: FormData): Promise<FormState> {
  const on = field(form, "enabled") === "on";
  const result = await dashboardCall("seller/protected/set", { enabled: on, accept_terms: field(form, "accept_terms") === "on", terms_version: field(form, "terms_version").slice(0, 20) });
  if (!result.ok) return { error: result.error };
  refresh();
  return { saved: true };
}
