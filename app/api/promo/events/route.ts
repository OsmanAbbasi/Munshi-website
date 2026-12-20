// Banner views and internal-link clicks from this site's pages, forwarded to the catalogue service
// (at most 20 of each; the service limits each visitor and counts only existing slides). Always answers 204.
import { callAccounts } from "../../../../lib/accounts/service";
import { automatedAgent, requestIp, withinRecordBudget } from "../../../../lib/traffic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ids = (value: unknown) => (Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === "string" && UUID.test(v)))].slice(0, 20) : []);

export async function POST(request: Request) {
  const done = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  // Same-site pages only (a beacon from this site carries its own origin).
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return done;
  const text = await request.text().catch(() => "");
  if (!text || text.length > 4000) return done;
  let data: { views?: unknown; clicks?: unknown };
  try {
    data = JSON.parse(text);
  } catch {
    return done;
  }
  const views = ids(data?.views);
  const clicks = ids(data?.clicks);
  if (!views.length && !clicks.length) return done;
  // No scripts or crawlers, and a per-IP budget, before the catalogue service is called.
  const ip = await requestIp();
  if (automatedAgent(request.headers.get("user-agent")) || !withinRecordBudget(ip)) return done;
  await callAccounts("analytics/promo", { views, clicks, ip }).catch(() => undefined);
  return done;
}
