import { adminPage, monthParam } from "../../../lib/admin/api";
import { ADMIN_TEXT as T, CHANNEL_LABELS } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";

type Traffic = {
  month: string;
  channels: { channel: string; searches: number; zero_results: number; impressions: number; clicks: number; views: number; orders: number; outbound_clicks: number }[];
  stores: { seller_id: string | null; integration_id: string | null; name: string | null; kind: string; impressions: number; clicks: number; views: number; orders: number; outbound_clicks: number }[];
  zero_results: { query: string; searches: number }[];
};

// Addendum D.2: totals by channel, every store (Munshi Mart and external integrations), and the
// searches that found nothing. Figures come from the nightly roll-up (yesterday and before).
export default async function AdminTraffic({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const month = monthParam((await searchParams).month);
  const { data, error } = await adminPage<Traffic>("traffic", { month });
  const report = (s: Traffic["stores"][number], format: string) =>
    `/admin/report?${s.seller_id ? `seller_id=${s.seller_id}` : `integration_id=${s.integration_id}`}&month=${month}&format=${format}`;
  return (
    <>
      <h1>{T.nav.traffic}</h1>
      <form className="admin-search">
        <input className="input" type="month" name="month" defaultValue={month} aria-label="Month" />
        <button className="btn btn-sm btn-primary">Show</button>
      </form>
      {!data ? <p className="form-error">{errorText(error)}</p> : (
        <>
          <h2>By channel</h2>
          <table className="admin-table">
            <thead><tr><th>Channel</th><th>Searches</th><th>Found nothing</th><th>Impressions</th><th>Clicks</th><th>Views</th><th>Outbound</th><th>Orders</th></tr></thead>
            <tbody>
              {data.channels.map((c) => <tr key={c.channel}><td>{CHANNEL_LABELS[c.channel] || c.channel}</td><td>{c.searches}</td><td>{c.zero_results}</td><td>{c.impressions}</td><td>{c.clicks}</td><td>{c.views}</td><td>{c.outbound_clicks}</td><td>{c.orders}</td></tr>)}
            </tbody>
          </table>
          <h2>By store</h2>
          <p className="muted">
            Impressions, clicks, views, outbound and orders are added up each night (about 2:30 am PKT), so today&rsquo;s activity appears tomorrow.
            Searches and &ldquo;found nothing&rdquo; are live. Every enabled store is listed, with zeros until its first night.
          </p>
          <table className="admin-table">
            <thead><tr><th>Store</th><th>Type</th><th>Impressions</th><th>Clicks</th><th>Views</th><th>Outbound</th><th>Orders</th><th>Report</th></tr></thead>
            <tbody>
              {data.stores.map((s) => (
                <tr key={s.seller_id || s.integration_id}>
                  <td>{s.name || "—"}</td><td>{s.kind === "integration" ? "Website" : "Munshi Mart"}</td>
                  <td>{s.impressions}</td><td>{s.clicks}</td><td>{s.views}</td><td>{s.outbound_clicks}</td><td>{s.orders}</td>
                  <td><a href={report(s, "pdf")}>PDF</a> · <a href={report(s, "csv")}>CSV</a></td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2>Searches that found nothing</h2>
          {data.zero_results.length ? (
            <ol>{data.zero_results.map((z) => <li key={z.query}>{z.query} ({z.searches})</li>)}</ol>
          ) : <p className="muted">{T.none}</p>}
        </>
      )}
    </>
  );
}
