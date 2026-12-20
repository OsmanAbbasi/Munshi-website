import Link from "next/link";
import { adminPage } from "../../../../lib/admin/api";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate, rupees } from "../../../../lib/orders/text";
import { RETURN_REASONS, RETURN_STATUS } from "../../../../lib/protected";

type Queue = {
  returns: { id: string; order_id: string; reason: string; status: string; created_at: string; order_number: string | null; total: number | null; held: number | null; refunded: number; store_name: string | null; buyer_name: string | null }[];
  refunds_due: { id: string; order_number: string; total: number; held_amount: number | null; refunded_amount: number; cancelled_at: string | null; store_name: string | null }[];
};

// Open returns (those the store rejected first) and refunds owed after Munshi cancelled a held order.
export default async function ReturnsQueue() {
  const { data, error } = await adminPage<Queue>("protected/returns");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  return (
    <>
      <p><Link href="/admin/protected">← Munshi Protected</Link></p>
      <h1>Returns and refunds</h1>
      <section className="dashboard-card">
        <h2>Open returns ({data.returns.length})</h2>
        {data.returns.length ? (
          <table className="admin-table">
            <tbody>
              {data.returns.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/admin/protected/returns/${r.id}`}>{r.order_number || "return"}</Link></td>
                  <td>{RETURN_STATUS[r.status] || r.status}</td>
                  <td>{RETURN_REASONS[r.reason] || r.reason}</td>
                  <td>{r.store_name || "—"} · {r.buyer_name || "—"}</td>
                  <td>{rupees(r.held || 0)}</td>
                  <td>{formatDate(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted">No open returns.</p>}
      </section>
      <section className="dashboard-card">
        <h2>Refunds owed ({data.refunds_due.length})</h2>
        {data.refunds_due.length ? (
          <ul>
            {data.refunds_due.map((o) => (
              <li key={o.id}><Link href={`/admin/orders/${o.id}#protected`}>{o.order_number}</Link> · {o.store_name || "—"} · owed {rupees(Number(o.held_amount || 0) - Number(o.refunded_amount || 0))}{o.cancelled_at ? ` · cancelled ${formatDate(o.cancelled_at)}` : ""}</li>
            ))}
          </ul>
        ) : <p className="muted">None.</p>}
      </section>
    </>
  );
}
