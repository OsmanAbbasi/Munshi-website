import Link from "next/link";
import { errorText } from "../../../../lib/accounts/text";
import { dashboardPage } from "../../../../lib/seller/api";
import type { StoreMonth } from "../../../../lib/admin/api";
import { STATS_TEXT as T } from "../../../../lib/admin/text";

const monthName = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

// Addendum D.1: the store's own figures for this month and earlier months (up to 12).
export default async function StatsPage({ searchParams }: { searchParams: Promise<{ months?: string }> }) {
  const months = (await searchParams).months === "12" ? 12 : 3;
  const { data, error } = await dashboardPage<{ months: StoreMonth[] }>("seller/stats", { months });
  return (
    <>
      <h1>{T.title}</h1>
      <p className="muted">{T.intro}</p>
      <nav className="tabs" aria-label={T.title}>
        <Link href="/seller/dashboard/stats" aria-current={months === 3 ? "page" : undefined}>3 months</Link>
        <Link href="/seller/dashboard/stats?months=12" aria-current={months === 12 ? "page" : undefined}>12 months</Link>
      </nav>
      {!data ? <p className="form-error">{errorText(error)}</p> : (
        <>
          <table className="admin-table">
            <thead><tr><th>Month</th><th>{T.searches}</th><th>{T.impressions}</th><th>{T.views}</th><th>{T.clicks}</th><th>{T.orders}</th></tr></thead>
            <tbody>
              {data.months.map((m, i) => (
                <tr key={m.month}>
                  <td>{monthName(m.month)} {i === 0 && !m.final ? <span className="muted">{T.inProgress}</span> : null}</td>
                  <td>{m.searches_appeared}</td><td>{m.impressions}</td><td>{m.views}</td><td>{m.clicks + m.outbound_clicks}</td><td>{m.orders}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.months[0] ? (
            <div className="admin-cards">
              <section className="dashboard-card">
                <h2>{T.topSearched}</h2>
                {data.months[0].top_searched.length ? <ol>{data.months[0].top_searched.map((p) => <li key={p.name}>{p.name} ({p.impressions})</li>)}</ol> : <p className="muted">—</p>}
              </section>
              <section className="dashboard-card">
                <h2>{T.topOrdered}</h2>
                {data.months[0].top_ordered.length ? <ol>{data.months[0].top_ordered.map((p) => <li key={p.name}>{p.name} ({p.orders})</li>)}</ol> : <p className="muted">—</p>}
              </section>
              <section className="dashboard-card">
                <h2>{T.missed}</h2>
                <p className="muted">{T.missedHint}</p>
                {data.months[0].missed_demand.length ? <ol>{data.months[0].missed_demand.map((q) => <li key={q.query}>{q.query} ({q.searches})</li>)}</ol> : <p className="muted">—</p>}
              </section>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
