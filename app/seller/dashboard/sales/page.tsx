import Link from "next/link";
import { dashboardPage, dashboardCall } from "../../../../lib/seller/api";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate } from "../../../../lib/orders/text";
import { HELP_TEXT, STATUS_TEXT, saleSummary, type SaleList, type SaleRow } from "../../../../lib/seller/sales";
import SaleRowActions from "../../../components/seller/SaleRowActions";

// The store's sales, grouped as scheduled, active and ended. Active and scheduled whole-store or category
// sales say how many products can now join; they join only when the store clicks "Add them".
export default async function SalesPage() {
  const { data, error } = await dashboardPage<SaleList>("seller/sales/list");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const groups: [string, SaleRow[]][] = [
    ["Active", data.sales.filter((s) => s.status === "active")],
    ["Scheduled", data.sales.filter((s) => s.status === "scheduled")],
    ["Ended", data.sales.filter((s) => !["active", "scheduled"].includes(s.status))],
  ];
  const growable = data.sales.filter((s) => ["active", "scheduled"].includes(s.status) && s.scope !== "products");
  const joinable = new Map(await Promise.all(growable.map(async (s) => {
    const r = await dashboardCall<{ count: number }>("seller/sales/joinable", { campaign_id: s.id });
    return [s.id, r.ok ? r.data.count : 0] as const;
  })));
  return (
    <>
      <h1>Sales</h1>
      <p className="muted">{HELP_TEXT}</p>
      <p><Link className="btn btn-primary" href="/seller/dashboard/sales/new">Create sale</Link></p>
      {data.sales.length === 0 ? <p className="muted">No sales yet.</p> : null}
      {groups.map(([title, list]) => list.length ? (
        <section key={title} className="dashboard-card">
          <h2>{title} <small className="muted">{list.length}</small></h2>
          <ul className="sale-list">
            {list.map((s) => (
              <li key={s.id}>
                <div>
                  <strong>{s.name}</strong> <span className={`badge ${s.status === "active" ? "badge-success" : s.status === "scheduled" ? "badge-primary" : "badge-neutral"}`}>{STATUS_TEXT[s.status]}</span>
                  <p className="muted">{saleSummary(s)}</p>
                  <p className="muted">{formatDate(s.starts_at)} – {formatDate(s.ended_at || s.ends_at)}{s.status === "ended_by_admin" && s.end_reason ? ` · Munshi's reason: ${s.end_reason}` : ""}</p>
                </div>
                <SaleRowActions id={s.id} status={s.status} name={s.name} joinable={joinable.get(s.id) || 0} />
              </li>
            ))}
          </ul>
        </section>
      ) : null)}
    </>
  );
}
