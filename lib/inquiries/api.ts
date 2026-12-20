import "server-only";
// Question calls. Like orders, each call carries the signed-in
// user's token; the catalogue service finds the buyer or store from it and shows each side
// only its own questions, with the other side's messages filtered.
export { ordersCall as inquiriesCall, buyerPage } from "../orders/api";

export type Inquiry = {
  id: string;
  inquiry_code: string;
  product_id: string | null;
  product_name: string | null;
  status: "open" | "answered_by_munshi" | "awaiting_seller" | "answered_by_seller" | "closed";
  notify_whatsapp: boolean;
  created_at: string;
  last_activity_at: string;
  closed_at: string | null;
  store_name?: string | null;
};

export type InquiryMessage = {
  id: number;
  sender: "buyer" | "seller" | "munshi";
  text: string;
  pending?: boolean;
  hidden?: boolean;
  to?: "store" | "munshi" | null;
  created_at: string;
};

export type InquiryThread = { inquiry: Inquiry; messages: InquiryMessage[] };
export type InquiryList = { page: number; inquiries: Inquiry[]; waiting?: number | null };
