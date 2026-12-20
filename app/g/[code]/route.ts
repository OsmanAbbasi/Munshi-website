// Short permanent product links from WhatsApp search results, /g/<code>-<letter>.
// The catalogue service resolves the code: a Munshi Mart product opens its page; a store product goes to
// that store's own page (counted, with utm tags, like /go/ links); a product that is no longer listed
// opens a Konnect search for it; anything else goes to Konnect. Never an open redirect.
import { NextResponse } from "next/server";
import { requestIp, resolveShortLink } from "../../../lib/traffic";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const target = await resolveShortLink(code, await requestIp());
  const response = NextResponse.redirect(new URL(target, request.url), 302);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
