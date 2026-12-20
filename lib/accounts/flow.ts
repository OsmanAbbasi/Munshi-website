import "server-only";
import { WHATSAPP_NUMBER } from "../brand";
import { verificationLink, type VerificationPurpose } from "./model";
import { pendingVerification } from "./session";
import type { FlowState } from "../../app/account/actions";

/** Where a returning visitor left off: their open verification for this page, if any. */
export async function initialFlow(purpose: VerificationPurpose): Promise<FlowState> {
  const pending = await pendingVerification();
  if (!pending || pending.purpose !== purpose || Date.parse(pending.expiresAt) <= Date.now() - 30 * 60_000) return { step: "form", purpose };
  return { step: "verify", purpose, code: pending.code, link: verificationLink(WHATSAPP_NUMBER, pending.code), expiresAt: pending.expiresAt };
}

export const PRIVATE_PAGE = { robots: { index: false, follow: false } } as const;
