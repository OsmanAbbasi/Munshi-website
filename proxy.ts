// Session refresh for account pages only. The catalogue and every
// other page are untouched, so they stay fast and cacheable. Authorization is still
// checked in each page and Server Function; this only renews an expired access token.
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { ACCESS_COOKIE, REFRESH_COOKIE, sessionCookies } from "./lib/accounts/cookies";

// /deals is "not found" (a real 404) while the Deals page is switched off. The page checks again; this
// runs first because a page that has started streaming keeps a 200 status. Read at most once a minute.
let dealsSwitch: { on: boolean; until: number } | null = null;
async function dealsOn(): Promise<boolean> {
  if (process.env.NODE_ENV === "development" && process.env.MUNSHI_DEALS_ON === "1") return true;
  if (dealsSwitch && dealsSwitch.until > Date.now()) return dealsSwitch.on;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let on = false;
  try {
    if (url && key) {
      const response = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/marketplace_settings?select=deals_page_enabled&limit=1`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(3000), cache: "no-store",
      });
      const rows = response.ok ? await response.json() : [];
      on = Array.isArray(rows) && rows[0]?.deals_page_enabled === true;
    }
  } catch {
    on = false;
  }
  dealsSwitch = { on, until: Date.now() + 60_000 };
  return on;
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/deals") {
    return (await dealsOn()) ? NextResponse.next() : NextResponse.rewrite(new URL("/deals-not-found", request.url), { status: 404 });
  }
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (request.cookies.get(ACCESS_COOKIE)?.value || !refresh || refresh.length > 512) return NextResponse.next();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();
  let session: { access_token: string; refresh_token: string; expires_in: number } | null = null;
  try {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.refreshSession({ refresh_token: refresh });
    if (!error && data.session) session = data.session;
  } catch {
    session = null;
  }
  if (!session) {
    // An unusable refresh token is removed; the visitor is simply signed out.
    request.cookies.delete(REFRESH_COOKIE);
    const response = NextResponse.next({ request });
    response.cookies.delete(REFRESH_COOKIE);
    return response;
  }
  const cookies = sessionCookies(session);
  for (const cookie of cookies) request.cookies.set(cookie.name, cookie.value);
  const response = NextResponse.next({ request });
  for (const cookie of cookies) response.cookies.set(cookie);
  return response;
}

export const config = {
  matcher: ["/deals", "/account", "/signin", "/seller/account", "/seller/signin", "/seller/register", "/seller/reset-password", "/seller/dashboard", "/seller/dashboard/:path*", "/admin", "/admin/:path*"],
};
