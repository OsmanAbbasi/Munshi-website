"use server";
// "I received my order", and order disputes from both sides. Every call goes
// through the catalogue service with the signed-in person's own token; the service and the database
// check that the order is theirs and that the step is allowed.
import { refresh } from "next/cache";
import { ordersCall } from "../lib/orders/api";
import { dashboardCall } from "../lib/seller/api";

export type DisputeState = { error?: string; done?: boolean };
const done = (result: { ok: true } | { ok: false; error: string }): DisputeState => {
  if (!result.ok) return { error: result.error };
  refresh();
  return { done: true };
};

export async function markReceived(orderId: string): Promise<DisputeState> {
  return done(await ordersCall("buyer/orders/received", { order_id: orderId }));
}

export async function openDispute(role: "buyer" | "seller", orderId: string, reason: string, explanation: string, evidenceIds: string[]): Promise<DisputeState> {
  const payload = { order_id: orderId, reason, explanation, evidence_ids: evidenceIds };
  return done(role === "buyer" ? await ordersCall("buyer/orders/dispute", payload) : await dashboardCall("seller/orders/dispute", payload));
}

export async function respondDispute(role: "buyer" | "seller", disputeId: string, text: string, evidenceIds: string[]): Promise<DisputeState> {
  const payload = { dispute_id: disputeId, text, evidence_ids: evidenceIds };
  return done(role === "buyer" ? await ordersCall("buyer/orders/dispute/respond", payload) : await dashboardCall("seller/orders/dispute/respond", payload));
}
