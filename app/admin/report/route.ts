// Addendum D.3: a store's or integration's monthly report as PDF or CSV, for answering a store's
// request to support. Admins only: the catalogue service checks the role and answers "not found"
// to everyone else.
import { adminCall, MONTH } from "../../../lib/admin/api";
import { reportCsv, reportPdf, type Report } from "../../../lib/admin/report";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sellerId = url.searchParams.get("seller_id") || "";
  const integrationId = url.searchParams.get("integration_id") || "";
  const month = url.searchParams.get("month") || "";
  const format = url.searchParams.get("format") === "csv" ? "csv" : "pdf";
  if (!MONTH.test(month) || !(UUID.test(sellerId) || UUID.test(integrationId))) return new Response("Not found", { status: 404 });
  const result = await adminCall<Report>("report", UUID.test(sellerId) ? { seller_id: sellerId, month } : { integration_id: integrationId, month });
  if (!result.ok) return new Response("Not found", { status: 404 });
  const name = `munshi-report-${result.data.store_name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "store"}-${month}.${format}`;
  const headers = { "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  if (format === "csv") return new Response(reportCsv(result.data), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  return new Response(Buffer.from(reportPdf(result.data)), { headers: { ...headers, "Content-Type": "application/pdf" } });
}
