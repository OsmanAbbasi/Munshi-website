"use server";
// A buyer cancels their own order while it waits for the store.
import { refresh } from "next/cache";
import { ordersCall } from "../../lib/orders/api";
import { processPhoto } from "../../lib/seller/images";
import { fileProblem, PHOTO_LIMITS } from "../../lib/seller/photo-rules";

export type CancelState = { error?: string; done?: boolean };

/** Step 1: a one-time link into the private payment-proofs bucket's staging area. */
export async function startProofUpload(orderId: string, type: string, size: number): Promise<{ ok: true; proof_id: string; bucket: string; path: string; token: string } | { ok: false; error: string }> {
  const problem = fileProblem({ type, size }, PHOTO_LIMITS.smallBytes);
  if (problem) return { ok: false, error: problem };
  const result = await ordersCall<{ proof_id: string; bucket: string; path: string; token: string }>("buyer/orders/proof/start", { order_id: orderId, content_type: type, bytes: size });
  return result.ok ? { ok: true, ...result.data } : { ok: false, error: result.error };
}

/** Steps 2-3: decode and re-encode on this server, then submit the proof. */
export async function finishProofUpload(orderId: string, proofId: string): Promise<CancelState> {
  const transfer = await ordersCall<{ source_url: string; target_url: string }>("buyer/orders/proof/transfer", { order_id: orderId, proof_id: proofId });
  if (!transfer.ok) return { error: transfer.error };
  try {
    await processPhoto(transfer.data.source_url, transfer.data.target_url, "proof");
  } catch (error) {
    return { error: error instanceof Error && /^[a-z_]+$/.test(error.message) ? error.message : "photo_unreadable" };
  }
  const commit = await ordersCall("buyer/orders/proof/commit", { order_id: orderId, proof_id: proofId });
  if (!commit.ok) return { error: commit.error };
  refresh();
  return { done: true };
}

export async function cancelOrder(orderId: string): Promise<CancelState> {
  const result = await ordersCall("buyer/orders/cancel", { order_id: orderId });
  if (!result.ok) return { error: result.error };
  refresh();
  return { done: true };
}
