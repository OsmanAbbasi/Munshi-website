// "View all on Munshi Konnect" from a WhatsApp search, /k/<code>. Konnect shows that
// search's saved list (or, once it has expired, a fresh search for the same words).
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const target = /^[A-Za-z0-9]{7}$/.test(code) ? `/konnect?v=${code}` : "/konnect";
  const response = NextResponse.redirect(new URL(target, request.url), 302);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
