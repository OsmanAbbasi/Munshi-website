// Session cookie names and options, shared by Server Functions (session.ts) and proxy.ts.
import type { Session } from "./service";

export const ACCESS_COOKIE = "mm-at";
export const REFRESH_COOKIE = "mm-rt";
export const VERIFY_COOKIE = "mm-verify";
export const SESSION_DAYS = 30;

export const COOKIE_BASE = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

export function sessionCookies(session: Session) {
  return [
    { name: ACCESS_COOKIE, value: session.access_token, ...COOKIE_BASE, maxAge: Math.min(Math.max(Number(session.expires_in) || 3600, 60), 86_400) },
    { name: REFRESH_COOKIE, value: session.refresh_token, ...COOKIE_BASE, maxAge: SESSION_DAYS * 86_400 },
  ];
}
