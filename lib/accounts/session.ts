import "server-only";
// The signed-in session: Supabase access and refresh tokens in httpOnly cookies.
// Only the anonymous key is used here; Supabase Auth checks the tokens.
// Cookies are written only in Server Functions, Route Handlers and proxy.ts.
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { accountFromUser, decodePending, encodePending, type Account, type PendingVerification } from "./model";
import type { Session } from "./service";
import { ACCESS_COOKIE, COOKIE_BASE, REFRESH_COOKIE, VERIFY_COOKIE, sessionCookies } from "./cookies";

export { ACCESS_COOKIE, REFRESH_COOKIE, VERIFY_COOKIE };

const base = COOKIE_BASE;

export function anonClient(accessToken?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(accessToken ? { global: { headers: { Authorization: `Bearer ${accessToken}` } } } : {}),
  });
}

export async function saveSession(session: Session) {
  const store = await cookies();
  for (const cookie of sessionCookies(session)) store.set(cookie);
}

export async function clearSession() {
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
}

/**
 * Sign-out: ends this session at Supabase Auth, so the tokens stop working even if they were
 * copied, then deletes the cookies. Best effort: the cookies are deleted whatever Auth answers.
 */
export async function endSession() {
  const store = await cookies();
  const access = store.get(ACCESS_COOKIE)?.value;
  const refresh = store.get(REFRESH_COOKIE)?.value;
  try {
    await revokeSession(access, refresh);
  } catch {
    // Auth unreachable: the cookies still go.
  }
  await clearSession();
}

async function revokeSession(access?: string, refresh?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return;
  let token = access && access.length <= 4096 ? access : undefined;
  if (!token && refresh && refresh.length <= 4096) {
    // The access token has expired: a fresh one for this session only, to end it.
    const { data } = (await anonClient()?.auth.refreshSession({ refresh_token: refresh })) ?? {};
    token = data?.session?.access_token;
  }
  if (!token) return;
  await fetch(`${url.replace(/\/$/, "")}/auth/v1/logout?scope=local`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
}

/** The signed-in account, checked with Supabase Auth on every call, or null. */
export async function currentAccount(): Promise<(Account & { accessToken: string }) | null> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token || token.length > 4096) return null;
  const client = anonClient();
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getUser(token);
    const account = error ? null : accountFromUser(data.user);
    return account ? { ...account, accessToken: token } : null;
  } catch {
    return null;
  }
}

export async function pendingVerification(): Promise<PendingVerification | null> {
  return decodePending((await cookies()).get(VERIFY_COOKIE)?.value);
}

export async function savePending(value: PendingVerification) {
  (await cookies()).set({ name: VERIFY_COOKIE, value: encodePending(value), ...base, maxAge: 15 * 60 });
}

export async function clearPending() {
  (await cookies()).delete(VERIFY_COOKIE);
}
