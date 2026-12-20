// Munshi Mart accounts.
// Pure helpers shared by the account server code and its tests. No secrets, no
// network, no Next.js imports. Interface text lives in ./text.ts.

export type VerificationPurpose = "buyer_signin" | "seller_register" | "password_reset";
export const PURPOSES: readonly VerificationPurpose[] = ["buyer_signin", "seller_register", "password_reset"];

/** The browser-held state of a started verification (an httpOnly cookie, 15 minutes). */
export type PendingVerification = {
  id: string;
  ticket: string;
  purpose: VerificationPurpose;
  code: string;
  expiresAt: string;
  name?: string;
  storeName?: string;
  next?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodePending(value: PendingVerification): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

export function decodePending(raw: string | undefined | null): PendingVerification | null {
  if (!raw || raw.length > 2000) return null;
  try {
    const value = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (!value || typeof value !== "object") return null;
    if (!UUID.test(value.id) || !/^[0-9a-f]{64}$/.test(value.ticket)) return null;
    if (!PURPOSES.includes(value.purpose) || !/^MM-\d{6}$/.test(value.code)) return null;
    if (typeof value.expiresAt !== "string") return null;
    return {
      id: value.id,
      ticket: value.ticket,
      purpose: value.purpose,
      code: value.code,
      expiresAt: value.expiresAt,
      ...(typeof value.name === "string" ? { name: value.name.slice(0, 80) } : {}),
      ...(typeof value.storeName === "string" ? { storeName: value.storeName.slice(0, 80) } : {}),
      ...(typeof value.next === "string" ? { next: safeNext(value.next) } : {}),
    };
  } catch {
    return null;
  }
}

/** Only same-site paths, so a sign-in link can never send someone to another website. */
export function safeNext(value: unknown, fallback = "/account"): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text.startsWith("/") || text.startsWith("//") || text.startsWith("/\\") || text.length > 300) return fallback;
  if (/[\u0000-\u001f]/.test(text)) return fallback;
  return text;
}

/** The WhatsApp link that fills in the code for the user to send to Munshi. */
export function verificationLink(munshiNumber: string, code: string): string {
  return `https://wa.me/${munshiNumber.replace(/\D/g, "")}?text=${encodeURIComponent(code)}`;
}

/** The first client address from the hosting proxy's header (used only for rate limits, hashed by the service). */
export function clientIp(forwardedFor: string | null, realIp: string | null): string {
  const first = (forwardedFor || "").split(",")[0]?.trim() || (realIp || "").trim();
  return /^[0-9a-f:.]{2,45}$/i.test(first) ? first : "unknown";
}

/** Store names and display names as the service accepts them. */
export function cleanName(value: unknown, max = 80): string {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function passwordProblem(password: unknown, confirm: unknown): "weak_password" | "password_mismatch" | null {
  if (typeof password !== "string" || password.length < 8 || new TextEncoder().encode(password).length > 72 || !password.trim()) return "weak_password";
  if (password !== confirm) return "password_mismatch";
  return null;
}

/** Signature for a request to the catalogue service: HMAC-SHA256 over "<timestamp ms>.<body>". */
export async function signedHeaders(secret: string, body: string, timestamp = Date.now()): Promise<Record<string, string>> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${body}`));
  const hex = [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return { "X-Munshi-Timestamp": String(timestamp), "X-Munshi-Signature": `v1=${hex}` };
}

/** The account claims carried in a Supabase access token (already verified by Supabase Auth). */
export type Account = { userId: string; phone: string | null; admin: boolean };

export function accountFromUser(user: { id?: unknown; app_metadata?: Record<string, unknown> } | null | undefined): Account | null {
  if (!user || typeof user.id !== "string" || !UUID.test(user.id)) return null;
  const meta = user.app_metadata || {};
  const phone = typeof meta.phone_e164 === "string" && /^\+[1-9]\d{7,14}$/.test(meta.phone_e164) ? meta.phone_e164 : null;
  return { userId: user.id, phone, admin: meta.role === "admin" };
}

/** "+923001234567" -> "+92 300 ****567", for showing someone their own number. */
export function maskedPhone(phone: string | null): string {
  if (!phone) return "";
  if (phone.startsWith("+92") && phone.length === 13) return `+92 ${phone.slice(3, 6)} ****${phone.slice(-3)}`;
  return `${phone.slice(0, 4)}****${phone.slice(-3)}`;
}
