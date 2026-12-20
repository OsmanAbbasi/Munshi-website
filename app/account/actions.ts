"use server";
// Account Server Actions. Every action re-checks its input;
// the catalogue service checks the verification, rate limits and ownership again.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { WHATSAPP_NUMBER } from "../../lib/brand";
import { cleanName, clientIp, passwordProblem, safeNext, verificationLink, type VerificationPurpose, PURPOSES } from "../../lib/accounts/model";
import { callAccounts, type Session } from "../../lib/accounts/service";
import { clearPending, endSession, pendingVerification, saveSession, savePending } from "../../lib/accounts/session";
import { SELLER_TERMS_VERSION } from "../../lib/accounts/text";

export type FlowState = {
  step: "form" | "verify" | "password";
  purpose: VerificationPurpose;
  error?: string;
  code?: string;
  link?: string;
  expiresAt?: string;
};

async function ip() {
  const h = await headers();
  return clientIp(h.get("x-forwarded-for"), h.get("x-real-ip"));
}

const field = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

async function startVerification(prev: FlowState, form: FormData): Promise<FlowState> {
  const purpose = field(form, "purpose") as VerificationPurpose;
  if (!PURPOSES.includes(purpose)) return { ...prev, error: "invalid_request" };
  const name = cleanName(field(form, "name"));
  const storeName = cleanName(field(form, "store_name"));
  if (purpose === "buyer_signin" && name.length < 2) return { step: "form", purpose, error: "name_required" };
  if (purpose === "seller_register") {
    if (storeName.length < 2) return { step: "form", purpose, error: "invalid_store_name" };
    if (field(form, "terms") !== "accepted") return { step: "form", purpose, error: "terms_required" };
  }
  const result = await callAccounts<{ verification_id: string; ticket: string; code: string; expires_at: string }>(
    "verification/start",
    { phone: field(form, "phone").slice(0, 32), purpose, ip: await ip() },
  );
  if (!result.ok) return { step: "form", purpose, error: result.error };
  await savePending({
    id: result.data.verification_id,
    ticket: result.data.ticket,
    purpose,
    code: result.data.code,
    expiresAt: result.data.expires_at,
    ...(name ? { name } : {}),
    ...(storeName ? { storeName } : {}),
    next: safeNext(field(form, "next"), purpose === "buyer_signin" ? "/account" : "/seller/account"),
  });
  return { step: "verify", purpose, code: result.data.code, link: verificationLink(WHATSAPP_NUMBER, result.data.code), expiresAt: result.data.expires_at };
}

/** After the code was sent: buyers are signed in; sellers choose a password first. */
async function finishVerification(prev: FlowState, form: FormData): Promise<FlowState> {
  const pending = await pendingVerification();
  if (!pending) return { step: "form", purpose: prev.purpose, error: "verification_expired" };
  const base = { verification_id: pending.id, ticket: pending.ticket, ip: await ip() };
  let session: Session;
  let target = pending.next || "/account";
  if (pending.purpose === "buyer_signin") {
    const result = await callAccounts<{ session: Session }>("buyer/signin", { ...base, name: pending.name || "" });
    if (!result.ok) return { ...prev, step: result.error === "not_verified" ? "verify" : "form", error: result.error };
    session = result.data.session;
  } else {
    const password = field(form, "password");
    if (!password) return { ...prev, step: "password", error: undefined };
    const problem = passwordProblem(password, field(form, "confirm"));
    if (problem) return { ...prev, step: "password", error: problem };
    const result = pending.purpose === "seller_register"
      ? await callAccounts<{ session: Session; seller: { claimed: boolean } }>("seller/register", { ...base, store_name: pending.storeName || "", password, terms_version: SELLER_TERMS_VERSION })
      : await callAccounts<{ session: Session; seller: { claimed: boolean } }>("seller/reset-password", { ...base, password });
    if (!result.ok) return { ...prev, step: result.error === "weak_password" ? "password" : "form", error: result.error };
    session = result.data.session;
    target = pending.purpose === "seller_register" ? `/seller/account?welcome=${result.data.seller.claimed ? "claimed" : "created"}` : "/seller/dashboard";
  }
  await saveSession(session);
  await clearPending();
  redirect(target);
}

async function restartVerification(prev: FlowState): Promise<FlowState> {
  await clearPending();
  return { step: "form", purpose: prev.purpose };
}

/** One action for the whole flow: the form's "intent" field says which step. */
export async function verificationFlow(prev: FlowState, form: FormData): Promise<FlowState> {
  const intent = field(form, "intent");
  if (intent === "start") return startVerification(prev, form);
  if (intent === "finish") return finishVerification(prev, form);
  if (intent === "restart") return restartVerification(prev);
  return { ...prev, error: "invalid_request" };
}

export type SignInState = { error?: string };

export async function sellerSignIn(_prev: SignInState, form: FormData): Promise<SignInState> {
  const result = await callAccounts<{ session: Session }>("seller/signin", {
    phone: field(form, "phone").slice(0, 32),
    password: field(form, "password").slice(0, 200),
    ip: await ip(),
  });
  if (!result.ok) return { error: result.error };
  await saveSession(result.data.session);
  redirect("/seller/dashboard");
}

export async function signOut() {
  await endSession();
  await clearPending();
  redirect("/");
}
