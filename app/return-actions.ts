"use server";
// Munshi Protected returns. Buyers ask for a return and send the item back; stores
// accept (with their return address), reject (Munshi then decides) or confirm they got it back. Every
// call goes through the catalogue service with the signed-in person's own token.
import { refresh } from "next/cache";
import { ordersCall } from "../lib/orders/api";
import { dashboardCall } from "../lib/seller/api";

export type ReturnState = { error?: string; done?: boolean };
const done = (result: { ok: true } | { ok: false; error: string }): ReturnState => {
  if (!result.ok) return { error: result.error };
  refresh();
  return { done: true };
};

export async function requestReturn(orderId: string, reason: string, description: string, photoIds: string[]): Promise<ReturnState> {
  return done(await ordersCall("buyer/returns/request", { order_id: orderId, reason, description: description.slice(0, 1000), photos: photoIds.slice(0, 5) }));
}

export async function shipReturn(returnId: string, courier: string, tracking: string): Promise<ReturnState> {
  return done(await ordersCall("buyer/returns/ship", { return_id: returnId, courier: courier.slice(0, 40), tracking: tracking.slice(0, 40) }));
}

export async function sellerReturnAction(returnId: string, action: "accept" | "reject" | "received", text: string): Promise<ReturnState> {
  return done(await dashboardCall("seller/returns/action", { return_id: returnId, action, text: text.slice(0, 500) }));
}
