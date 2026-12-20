"use server";
// Ratings and reviews: the buyer's and the store's Server Functions. Every call goes
// through the catalogue service with the signed-in person's own token; the service and the database
// check that the order, review or reply is theirs. Photos and evidence: a one-time link into a private
// staging area, then this server decodes and re-encodes the image (review photos become public).
import { refresh } from "next/cache";
import { ordersCall } from "../lib/orders/api";
import { dashboardCall } from "../lib/seller/api";
import { processPhoto } from "../lib/seller/images";
import { fileProblem, PHOTO_LIMITS } from "../lib/seller/photo-rules";

export type ReviewState = { error?: string; done?: boolean; hidden?: boolean };
type Role = "buyer" | "seller";
const call = <T,>(role: Role, path: string, payload: Record<string, unknown>) =>
  role === "buyer" ? ordersCall<T>(`buyer/reviews/${path}`, payload) : dashboardCall<T>(`seller/reviews/${path}`, payload);

export async function startReviewUpload(role: Role, kind: "photo" | "evidence", type: string, size: number): Promise<{ ok: true; upload_id: string; bucket: string; path: string; token: string } | { ok: false; error: string }> {
  const problem = fileProblem({ type, size }, PHOTO_LIMITS.smallBytes);
  if (problem) return { ok: false, error: problem };
  const result = await call<{ upload_id: string; bucket: string; path: string; token: string }>(role, "upload/start", { kind, content_type: type, bytes: size });
  return result.ok ? { ok: true, ...result.data } : { ok: false, error: result.error };
}

export async function finishReviewUpload(role: Role, uploadId: string): Promise<{ ok: true; upload_id: string; url: string | null } | { ok: false; error: string }> {
  const transfer = await call<{ source_url: string; target_url: string; kind: string }>(role, "upload/transfer", { upload_id: uploadId });
  if (!transfer.ok) return { ok: false, error: transfer.error };
  try {
    await processPhoto(transfer.data.source_url, transfer.data.target_url, transfer.data.kind === "evidence" ? "proof" : "product");
  } catch (error) {
    return { ok: false, error: error instanceof Error && /^[a-z_]+$/.test(error.message) ? error.message : "photo_unreadable" };
  }
  const commit = await call<{ upload_id: string; url: string | null }>(role, "upload/commit", { upload_id: uploadId });
  return commit.ok ? { ok: true, ...commit.data } : { ok: false, error: commit.error };
}

const done = (result: { ok: true; data: { hidden?: boolean } } | { ok: false; error: string }): ReviewState => {
  if (!result.ok) return { error: result.error };
  refresh();
  return { done: true, hidden: result.data.hidden === true };
};

export type OrderReviewInput = {
  storeRating: number;
  deliveryRating: number;
  storeComment: string;
  items: { itemId: string; rating: number; comment: string; photoIds: string[] | null }[];
};

/** "Rate your order": store, delivery and every item together (all stars required); saved all at once. */
export async function saveOrderReview(orderId: string, input: OrderReviewInput): Promise<ReviewState> {
  return done(await ordersCall<{ hidden?: boolean }>("buyer/reviews/save", {
    order_id: orderId, store_rating: input.storeRating, delivery_rating: input.deliveryRating, store_comment: input.storeComment,
    items: input.items.map((i) => ({ item_id: i.itemId, rating: i.rating, comment: i.comment, ...(i.photoIds ? { photo_ids: i.photoIds } : {}) })),
  }));
}

export async function flagReply(replyId: string, reason: string, explanation: string, evidenceIds: string[]): Promise<ReviewState> {
  return done(await ordersCall<{ hidden?: boolean }>("buyer/reviews/flag", { reply_id: replyId, reason, explanation, evidence_ids: evidenceIds }));
}

export async function replyToReview(reviewType: string, reviewId: string, text: string): Promise<ReviewState> {
  return done(await dashboardCall<{ hidden?: boolean }>("seller/reviews/reply", { review_type: reviewType, review_id: reviewId, text }));
}

export async function flagReview(reviewType: string, reviewId: string, reason: string, explanation: string, evidenceIds: string[]): Promise<ReviewState> {
  return done(await dashboardCall<{ hidden?: boolean }>("seller/reviews/flag", { review_type: reviewType, review_id: reviewId, reason, explanation, evidence_ids: evidenceIds }));
}

export async function setStoreLink(_: ReviewState & { slug?: string }, form: FormData): Promise<ReviewState & { slug?: string }> {
  const result = await dashboardCall<{ slug: string; changed: boolean }>("seller/store-link", { slug: String(form.get("slug") || "") });
  if (!result.ok) return { error: result.error };
  refresh();
  return { done: true, slug: result.data.slug };
}
