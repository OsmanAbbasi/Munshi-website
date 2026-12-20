"use server";
// Munshi Connect request. The catalogue service takes the
// WhatsApp number from the signed-in account (verified with the Munshi code), never the form.
import { callAccounts } from "../../lib/accounts/service";
import { currentAccount } from "../../lib/accounts/session";
import { SELLER_SUPPORT } from "../../lib/seller-support";

// After a sent request the reply carries the seller support address: Connect clients get it only
// here, from the server, so it is never in the public page or its scripts.
export type ConnectState = { error?: string; sent?: boolean; sellerSupport?: string };

export async function sendConnectRequest(_prev: ConnectState, form: FormData): Promise<ConnectState> {
  const account = await currentAccount();
  if (!account) return { error: "signed_out" };
  const field = (name: string, max: number) => String(form.get(name) || "").slice(0, max);
  const result = await callAccounts("connect/request", {
    access_token: account.accessToken,
    store_name: field("store_name", 80),
    website_url: field("website_url", 200),
    platform: field("platform", 20),
    plan: field("plan", 20),
    contact_name: field("contact_name", 80),
    email: field("email", 120),
    message: field("message", 1000),
  });
  return result.ok ? { sent: true, sellerSupport: SELLER_SUPPORT.address } : { error: result.error };
}
