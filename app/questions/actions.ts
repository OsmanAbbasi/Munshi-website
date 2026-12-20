"use server";
// Buyer questions. The catalogue service checks the buyer's
// token; the bot answers from the listing and the store FAQ, or relays the question.
import { refresh } from "next/cache";
import { inquiriesCall } from "../../lib/inquiries/api";

export type AskState = { error?: string; inquiryId?: string; code?: string; warned?: boolean };
export type ReplyState = { error?: string; sent?: boolean; warned?: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (form: FormData, name: string) => String(form.get(name) ?? "").slice(0, 1000).trim();

export async function askQuestion(productId: string, _prev: AskState, form: FormData): Promise<AskState> {
  const question = text(form, "question");
  if (!UUID.test(productId) || question.length < 2) return { error: "invalid_question" };
  const result = await inquiriesCall<{ inquiry_id: string; inquiry_code: string; warned: boolean }>("buyer/inquiries/ask", {
    product_id: productId,
    question,
    notify: form.get("notify") === "on",
  });
  if (!result.ok) return { error: result.error };
  return { inquiryId: result.data.inquiry_id, code: result.data.inquiry_code, warned: result.data.warned };
}

export async function replyToQuestion(inquiryId: string, _prev: ReplyState, form: FormData): Promise<ReplyState> {
  const message = text(form, "text");
  if (!UUID.test(inquiryId) || !message) return { error: "invalid_question" };
  const result = await inquiriesCall<{ ok: true; warned: boolean }>("buyer/inquiries/reply", { inquiry_id: inquiryId, text: message });
  if (!result.ok) return { error: result.error };
  refresh();
  return { sent: true, warned: result.data.warned };
}

export async function closeQuestion(inquiryId: string): Promise<ReplyState> {
  if (!UUID.test(inquiryId)) return { error: "not_found" };
  const result = await inquiriesCall("buyer/inquiries/close", { inquiry_id: inquiryId });
  if (!result.ok) return { error: result.error };
  refresh();
  return { sent: true };
}
