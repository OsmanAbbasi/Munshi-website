// Munshi Protected words and types shared by the store, product, checkout, order,
// dashboard and admin pages. Nothing here is shown unless the global switch is on and the store opted in.
export const PROTECTION_PANEL =
  "Pay through Munshi and your payment is held until 3 days after delivery. Something wrong? Request a return within 3 days of delivery and get your refund through Munshi.";

export const RETURN_REASONS: Record<string, string> = {
  faulty: "Faulty or not working",
  not_as_described: "Not as described",
  wrong_item: "Wrong item",
  missing_parts: "Missing parts",
  change_of_mind: "Changed my mind",
};

export const RETURN_STATUS: Record<string, string> = {
  requested: "Return requested: waiting for the store",
  seller_accepted: "Accepted by the store: send it back",
  seller_rejected: "Rejected by the store: Munshi is deciding",
  in_transit: "On its way back to the store",
  received_by_seller: "The store has it back: Munshi will refund",
  refunded: "Refunded through Munshi",
  rejected_by_admin: "Return not accepted by Munshi",
  closed: "Closed",
};

export const PAYOUT_STATUS: Record<string, string> = {
  "n/a": "",
  awaiting_payment: "Waiting for your payment to Munshi",
  held: "Payment held by Munshi",
  ready: "Return window over: payment released to the store",
  released: "Paid to the store",
  refund_due: "Munshi owes you a refund",
  refunded: "Refunded through Munshi",
  partially_refunded: "Partly refunded through Munshi",
};

export type OrderReturn = {
  id: string; order_id: string; reason: string; description: string; photos: string[]; status: string;
  return_address: string | null; seller_note: string | null; return_courier: string | null; return_tracking: string | null;
  admin_decision: string | null; refund_amount: number | string | null; admin_note: string | null; created_at: string; decided_at: string | null;
  events: { to_status: string; actor: string; note: string | null; created_at: string }[];
};

export type ProtectedOrderFields = {
  protection?: "none" | "protected"; payout_status?: string; held_amount?: number | string | null; refunded_amount?: number | string | null;
  window_start?: string | null; release_at?: string | null;
  seller_id?: string;
};

/** The return window is open now (a Protected order, held money, before release_at). */
export function returnWindowOpen(order: ProtectedOrderFields, now: number): boolean {
  if (order.protection !== "protected" || !order.window_start || !order.release_at) return false;
  return ["held", "partially_refunded"].includes(order.payout_status || "") && Date.parse(order.release_at) > now;
}

/** Read the clock outside components (React purity). */
export const nowMs = () => Date.now();
