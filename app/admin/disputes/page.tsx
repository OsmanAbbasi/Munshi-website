import Link from "next/link";
import { adminPage } from "../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";
import { DISPUTE_REASONS, formatDate, rupees, trackingText } from "../../../lib/orders/text";

type Row = {
  id: string; order_id: string; kind: string; raised_by: string; reason: string; status: string; decision: string | null; responded_at: string | null;
  created_at: string; decided_at: string | null; order_number: string | null; order_status: string | null; total: number | null; payment_method: string | null;
  delivery_method: string | null; courier: string | null; tracking_number: string | null; store_name: string | null; buyer_name: string | null;
};

// Order disputes: buyers about delivery, stores about payment. Oldest open first.
export default async function AdminDisputes({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = (await searchParams).status === "resolved" ? "resolved" : "open";
  const { data, error } = await adminPage<{ disputes: Row[] }>("order-disputes/list", { status });
  return (
    <>
      <h1>{T.nav.disputes}</h1>
      <p className="muted">Munshi&rsquo;s decision is final. Nothing changes on the order until you decide; then both sides get a WhatsApp message and see it on the order.</p>
      <nav className="tabs" aria-label="Status">
        {["open", "resolved"].map((s) => <Link key={s} href={`/admin/disputes?status=${s}`} aria-current={status === s ? "page" : undefined}>{s}</Link>)}
      </nav>
      {!data ? <p className="form-error">{errorText(error)}</p> : !data.disputes.length ? <p className="muted">{T.none}</p> : (
        <table className="admin-table">
          <thead><tr><th>Raised</th><th>Order</th><th>Kind · reason</th><th>By</th><th>Store · buyer</th><th>Delivery</th><th>Other side</th><th /></tr></thead>
          <tbody>
            {data.disputes.map((d) => (
              <tr key={d.id}>
                <td>{formatDate(d.created_at)}</td>
                <td>{d.order_number} · {d.order_status} · {d.total != null ? rupees(d.total) : ""}</td>
                <td>{d.kind} · {DISPUTE_REASONS[d.reason] || d.reason}</td>
                <td>{d.raised_by === "seller" ? "Store" : "Buyer"}</td>
                <td>{d.store_name || "—"} · {d.buyer_name || "—"}</td>
                <td>{trackingText(d) || <span className="muted">no tracking</span>}</td>
                <td>{d.responded_at ? "answered" : "—"}</td>
                <td><Link className={status === "open" ? "btn btn-primary btn-sm" : undefined} href={`/admin/disputes/${d.id}`}>{status === "open" ? "Open" : d.decision}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
