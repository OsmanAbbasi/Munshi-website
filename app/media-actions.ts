"use server";
// Picture uploads for banners and category pictures (admins) and store logos and covers (the
// signed-in store). The catalogue service checks the account's role for the purpose on every step and chooses
// every path; this server decodes and re-encodes the staged picture in between (lib/media/process.ts).
import { callAccounts } from "../lib/accounts/service";
import { currentAccount } from "../lib/accounts/session";
import { processMedia } from "../lib/media/process";
import { MEDIA_MAX_BYTES, isMediaPurpose, specFromService, type MediaPurpose, type MediaSpec } from "../lib/media/specs";

export type MediaTicket = { ok: true; upload_id: string; path: string; token: string; spec: MediaSpec } | { ok: false; error: string };
export type MediaDone = { ok: true; url: string } | { ok: false; error: string };

const PREPARED_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);

async function call<T>(path: string, payload: Record<string, unknown>) {
  const account = await currentAccount();
  if (!account) return { ok: false as const, error: "signed_out" };
  return callAccounts<T>(`uploads/${path}`, { ...payload, access_token: account.accessToken });
}

/** Step 1: a one-time link into the private staging area, for the already resized picture. */
export async function startMediaUpload(purpose: MediaPurpose, type: string, size: number): Promise<MediaTicket> {
  if (!isMediaPurpose(purpose)) return { ok: false, error: "invalid_request" };
  if (!PREPARED_TYPES.has(type)) return { ok: false, error: "invalid_photo_type" };
  if (!Number.isInteger(size) || size < 1 || size > MEDIA_MAX_BYTES) return { ok: false, error: "photo_too_large" };
  const result = await call<{ upload_id: string; bucket: string; path: string; token: string; spec: unknown }>("sign", { purpose, content_type: type, bytes: size });
  if (!result.ok) return { ok: false, error: result.error };
  const spec = specFromService(result.data.spec);
  if (!spec || result.data.bucket !== "seller-uploads" || !/^media\/[0-9a-f-]{36}$/.test(result.data.path)) return { ok: false, error: "unavailable" };
  return { ok: true, upload_id: result.data.upload_id, path: result.data.path, token: result.data.token, spec };
}

/** Steps 2-3: decode, check and re-encode on this server, then the service confirms the stored file. */
export async function finishMediaUpload(uploadId: string): Promise<MediaDone> {
  if (typeof uploadId !== "string" || !/^[0-9a-f-]{36}$/.test(uploadId)) return { ok: false, error: "not_found" };
  const transfer = await call<{ purpose?: string; spec: unknown; source_url: string; target_url: string }>("transfer", { upload_id: uploadId });
  if (!transfer.ok) return { ok: false, error: transfer.error };
  const spec = specFromService(transfer.data.spec);
  if (!spec) return { ok: false, error: "unavailable" };
  try {
    await processMedia(transfer.data.source_url, transfer.data.target_url, spec, typeof transfer.data.purpose === "string" ? transfer.data.purpose : null);
  } catch (error) {
    return { ok: false, error: error instanceof Error && /^[a-z_]+$/.test(error.message) ? error.message : "photo_unreadable" };
  }
  const confirm = await call<{ url: string }>("confirm", { upload_id: uploadId });
  return confirm.ok ? { ok: true, url: confirm.data.url } : { ok: false, error: confirm.error };
}
