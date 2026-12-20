// Counted links to partner stores. The catalogue service
// checks the signed token, counts an outbound click and returns the store's product URL with
// Munshi's utm tags; anything else goes back to the homepage. Never an open redirect.
import { NextResponse } from "next/server";
import { requestIp, resolveGoLink } from "../../../lib/traffic";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const target = await resolveGoLink(token, await requestIp());
  const response = NextResponse.redirect(target || new URL("/", request.url), 302);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
