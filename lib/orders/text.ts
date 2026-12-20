// Interface text for checkout and orders. English first; kept
// out of components so it can be translated to Urdu later.

export const rupees = (value: number | string | null | undefined) =>
  `Rs ${Number(value || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;

export const STATUS_LABELS: Record<string, string> = {
  placed: "Waiting for the store",
  confirmed: "Confirmed",
  shipped: "On its way",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
export const statusLabel = (status: string) => STATUS_LABELS[status] || status;

/** "Delivered" means the store says so; the buyer (or 10 days, or Munshi) makes it received. */
export function receiptLabel(order: { status: string; received_at?: string | null; received_by?: string | null }, viewer: "buyer" | "seller"): string | null {
  if (order.received_at) return order.received_by === "system" ? "Received (confirmed automatically after 10 days)" : order.received_by === "admin" ? "Received (confirmed by Munshi)" : "Received (confirmed by the buyer)";
  if (order.status === "delivered") return viewer === "buyer" ? "Delivered: please confirm you received it" : "Delivered: waiting for the buyer to confirm (automatic after 10 days)";
  return null;
}

// The couriers offered when a store dispatches an order (the backend's shared/orders.js COURIERS; keep the same).
export const COURIERS = ["TCS", "Leopards", "M&P", "PostEx", "Trax", "Call Courier", "BlueEx", "Pakistan Post", "Rider (Bykea/InDrive)"];

export function trackingText(order: { delivery_method?: string | null; courier?: string | null; tracking_number?: string | null }): string | null {
  if (order.delivery_method === "self") return "Delivered by the store itself (own rider)";
  if (order.courier && order.tracking_number) return `${order.courier} · tracking number ${order.tracking_number}`;
  return null;
}

export const DISPUTE_REASONS: Record<string, string> = {
  not_received: "I did not receive it", wrong_item: "Wrong item", damaged: "Damaged", missing_items: "Items missing",
  fake_proof: "Fake payment proof", wrong_amount: "Wrong amount paid", payment_reversed: "Payment was reversed", other: "Something else",
};
export const DELIVERY_REASONS = ["not_received", "wrong_item", "damaged", "missing_items", "other"];
export const PAYMENT_REASONS = ["fake_proof", "wrong_amount", "payment_reversed", "other"];
export const DISPUTE_DECISIONS: Record<string, string> = {
  received: "The order was delivered; it is now complete.", not_delivered: "The order was not delivered; it is cancelled.",
  mark_paid: "The payment is accepted.", mark_unpaid: "The payment is not accepted; a new payment proof is needed.", no_change: "No change.",
};

export const STORE_STATUS_LABELS: Record<string, string> = {
  placed: "New: confirm or cancel",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const formatDate = (value: string | null | undefined) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" });
};

export const PAYMENT_LABELS: Record<string, string> = { cod: "Cash on delivery", bank_transfer: "Bank transfer", jazzcash: "JazzCash", easypaisa: "Easypaisa", manual_transfer: "Transfer", munshi_protected: "Munshi Protected (Munshi's account)" };
export const PAYMENT_STATUS: Record<string, string> = { unpaid: "Not paid yet", proof_submitted: "Proof sent, waiting for the store", paid: "Paid", refunded: "Refunded" };
export const SAFETY_LINE = "Munshi never asks for card numbers, PINs, one-time codes or passwords. Never share them with anyone.";

export const ORDER_TEXT = {
  checkout: {
    title: "Checkout",
    signInTitle: "Sign in to place your order",
    signInIntro: "Orders need a verified WhatsApp number, so the store and Munshi can reach you about delivery. No password: you send a short code to Munshi on WhatsApp.",
    signIn: "Sign in with WhatsApp",
    empty: "Your cart is empty.",
    browse: "Browse products",
    checking: "Checking current prices and stock…",
    unavailable: (n: number) => `${n} item${n === 1 ? " is" : "s are"} no longer available and will not be ordered.`,
    capped: (stock: number) => `Only ${stock} in stock`,
    storeHeading: (name: string) => `From ${name}`,
    perStore: "Each store gets its own order and confirms it separately.",
    subtotal: "Subtotal",
    delivery: "Delivery charge",
    deliveryNote: "Added by the store when it confirms, if any.",
    total: "Total before delivery",
    addressTitle: "Delivery address",
    savedAddress: "Saved addresses",
    newAddress: "A new address",
    recipient: "Recipient name",
    phone: "Phone number for delivery",
    phoneHint: "The store sees this only after it confirms your order.",
    addressLine: "Address (house, street)",
    area: "Area (optional)",
    city: "City",
    notes: "Delivery notes (optional)",
    saveAddress: "Save this address for next time",
    paymentTitle: "Payment",
    cod: "Cash on delivery",
    codNote: "Pay the rider when your order arrives.",
    paymentFor: (store: string) => `Payment for ${store}`,
    transferNote: "We send the account details once the store confirms your order. Please don't pay before that.",
    notify: "Send me updates about this order on WhatsApp (placed, confirmed, on its way, delivered). Never marketing.",
    place: "Place order",
    placing: "Placing your order…",
    privacy: "Your phone number and address go only to the store you order from, and only after it confirms the order.",
    partial: "Some orders could not be placed:",
    retry: "Check your cart and try again.",
  },
  orders: {
    title: "Your orders",
    none: "You have no orders yet.",
    placed: (numbers: string) => `Order placed: ${numbers}. The store will confirm it through Munshi, and we'll message you on WhatsApp.`,
    items: (n: number) => `${n} item${n === 1 ? "" : "s"}`,
    view: "View",
    back: "All orders",
    from: "From",
    timeline: "Status",
    deliverTo: "Delivering to",
    cancel: "Cancel order",
    cancelConfirm: "Cancel this order? The store will be told.",
    cancelled: "Order cancelled.",
    cancelNote: "You can cancel until the store confirms the order.",
    payment: "Payment",
    orderNumber: "Order",
    payTitle: "Payment",
    payTo: (total: string) => `Please pay ${total} to:`,
    accountTitle: "Account title",
    accountNumber: "Account number / IBAN",
    bank: "Bank",
    note: "Note",
    payAfterConfirm: "The account details appear here once the store confirms your order. Please don't pay before that.",
    uploadProof: "Upload payment screenshot",
    uploading: "Uploading…",
    proofSent: "Proof sent. The store will check it.",
    proofs: "Payment proofs",
    proofStatus: (s: string) => ({ submitted: "Waiting for the store", accepted: "Accepted", rejected: "Not accepted" } as Record<string, string>)[s] || s,
    whatsappProof: "You can also reply to Munshi's confirmation message on WhatsApp with the screenshot.",
    actor: (actor: string) => ({ buyer: "you", seller: "the store", admin: "Munshi", system: "Munshi" } as Record<string, string>)[actor] || actor,
  },
  store: {
    title: "Orders",
    waiting: (n: number) => `${n} new order${n === 1 ? "" : "s"} waiting for you. Please confirm or cancel within 24 hours; unanswered orders are cancelled after 48 hours.`,
    none: "No orders here yet.",
    all: "All",
    contactHidden: "The buyer's name, phone number and address appear here after you confirm the order.",
    buyer: "Deliver to",
    city: "City",
    deliveryFee: "Delivery charge (optional, Rs)",
    confirm: "Confirm order",
    cancelReason: "Reason for cancelling",
    cancel: "Cancel order",
    ship: "Mark shipped",
    deliver: "Mark delivered",
    whatsappHint: (no: string) => `You can also reply on WhatsApp: Confirm ${no}, Cancel ${no} reason, Shipped ${no} TCS 1234567890 (or Shipped ${no} self), Delivered ${no}.`,
    updated: "Order updated.",
    feeLine: (amount: string, status: string) => `Munshi fee: ${amount} (${status})`,
    markPaid: "Mark paid",
    notPaid: "Ask for new proof",
    notPaidReason: "What's wrong with the proof?",
    paymentHint: (no: string) => `On WhatsApp: Paid ${no}, or Not paid ${no} reason.`,
    actor: (actor: string) => ({ buyer: "the buyer", seller: "you", admin: "Munshi", system: "Munshi" } as Record<string, string>)[actor] || actor,
  },
  fees: {
    title: "Fees",
    intro: "Munshi's fee is charged on each order you confirm. You receive a monthly statement; pay it within 15 days.",
    thisMonth: "This month",
    accrued: "Fees owed",
    waived: "Fees waived",
    rule: (rate: number, minimum: number, until: string) =>
      `${(rate * 100).toLocaleString("en-PK")}% of the order amount (delivery charges excluded), at least Rs ${minimum.toLocaleString("en-PK")} per order. No fees on orders confirmed before ${until}.`,
    orders: "Confirmed this month",
    statements: "Monthly statements",
    noStatements: "No statements yet.",
    statementStatus: (status: string) => ({ open: "Open", issued: "Issued", paid: "Paid" } as Record<string, string>)[status] || status,
    due: (date: string) => `due ${date}`,
    feeStatus: (status: string | null) => ({ waived: "waived", accrued: "owed", reversed: "removed" } as Record<string, string>)[status || ""] || "—",
  },
};
