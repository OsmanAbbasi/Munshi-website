import Link from "next/link";
import { adminPage } from "../../../../lib/admin/api";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate, rupees } from "../../../../lib/orders/text";
import { LEDGER_TYPES } from "../../../components/admin/ProtectedOrderPanel";

type Sums = { received: number; released: number; fees: number; refunded: number; adjustments: number };
type Ledger = {
  page: number; types: string[];
  entries: { id: number; order_id: string | null; seller_id: string | null; type: string; amount: number; reference: string | null; note: string | null; created_at: string; order_number: string | null; store_name: string | null }[];
  reconcile: { weeks: (Sums & { week: string })[]; total: Sums & { held: number; difference: number } } | null;
};

// The append-only payments ledger with filters, and the weekly reconciliation
// (money received = released + fees + refunded + adjustments + still held).
export default async function LedgerPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const filters = { type: q.type || "", from: q.from || "", to: q.to || "", page: Number(q.page) || 1 };
  const { data, error } = await adminPage<Ledger>("protected/ledger", filters);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const t = data.reconcile?.total;
  return (
    <>
      <p><Link href="/admin/protected">← Munshi Protected</Link></p>
      <h1>Ledger and reconciliation</h1>
      {t ? (
        <section className="dashboard-card">
          <h2>Reconciliation (all time)</h2>
          <p>Received {rupees(t.received)} = released {rupees(t.released)} + fees {rupees(t.fees)} + refunded {rupees(t.refunded)}{Number(t.adjustments) ? ` + adjustments ${rupees(t.adjustments)}` : ""} + still held {rupees(t.held)}</p>
          <p className={Number(t.difference) === 0 ? "notice" : "form-error"}>{Number(t.difference) === 0 ? "Balanced." : `Difference: ${rupees(t.difference)}. Check the entries below.`}</p>
          <table className="admin-table">
            <thead><tr><th>Week from</th><th>Received</th><th>Released</th><th>Fees</th><th>Refunded</th></tr></thead>
            <tbody>
              {(data.reconcile?.weeks || []).map((w) => (
                <tr key={w.week}><td>{w.week}</td><td>{rupees(w.received)}</td><td>{rupees(w.released)}</td><td>{rupees(w.fees)}</td><td>{rupees(w.refunded)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
      <form className="admin-row" method="get">
        <select className="input" name="type" defaultValue={filters.type} aria-label="Type">
          <option value="">All types</option>
          {data.types.map((type) => <option key={type} value={type}>{LEDGER_TYPES[type] || type}</option>)}
        </select>
        <input className="input" type="date" name="from" defaultValue={filters.from} aria-label="From" />
        <input className="input" type="date" name="to" defaultValue={filters.to} aria-label="To" />
        <button className="btn btn-primary btn-sm">Filter</button>
      </form>
      <table className="admin-table">
        <tbody>
          {data.entries.map((e) => (
            <tr key={e.id}>
              <td>{formatDate(e.created_at)}</td>
              <td>{LEDGER_TYPES[e.type] || e.type}</td>
              <td>{rupees(e.amount)}</td>
              <td>{e.order_id ? <Link href={`/admin/orders/${e.order_id}#protected`}>{e.order_number || "order"}</Link> : "—"}</td>
              <td>{e.store_name || ""}</td>
              <td>{e.reference || ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.entries.length === 50 ? <p><Link href={`/admin/protected/ledger?${new URLSearchParams({ ...q, page: String(filters.page + 1) } as Record<string, string>)}`}>Older entries →</Link></p> : null}
    </>
  );
}
