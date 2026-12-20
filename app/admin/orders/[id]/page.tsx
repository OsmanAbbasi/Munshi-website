import Link from "next/link";
import { adminPage } from "../../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../../lib/admin/text";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate, rupees } from "../../../../lib/orders/text";
import ActionForm from "../../../components/admin/ActionForm";
import { cancelOrder, reverseFee } from "../../actions";
import ProtectedOrderPanel, { type LedgerRow } from "../../../components/admin/ProtectedOrderPanel";
import type { OrderReturn } from "../../../../lib/protected";

type Detail = {
  order: Record<string, unknown> & { id: string; order_number: string; status: string; subtotal: number; delivery_fee: number | null; total: number; fee_amount: number | null; fee_status: string | null; seller_id: string; sellers?: { store_name: string } | null; buyers?: { display_name: string | null; phone_e164: string | null } | null };
  items: { product_name: string; quantity: number; unit_price: number; line_total: number }[];
  events: { from_status: string | null; to_status: string; actor: string; note: string | null; created_at: string }[];
  proofs?: { id: string; source: string; status: string; reason: string | null; created_at: string; decided_at: string | null; url: string | null }[];
  // A Munshi Protected order's money trail and returns.
  ledger?: LedgerRow[];
  returns?: OrderReturn[];
};

// One order: details, history, admin cancellation and fee reversal.
export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data, error } = await adminPage<Detail>("orders/get", { order_id: id });
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const { order, items, events, proofs = [], ledger = [], returns = [] } = data;
  const show = (key: string) => (order[key] == null || order[key] === "" ? "—" : String(order[key]));
  return (
    <>
      <p><Link href="/admin/orders">← {T.nav.orders}</Link></p>
      <h1>{order.order_number}</h1>
      <section className="dashboard-card">
        <p>Status: {order.status} · Store: <Link href={`/admin/sellers/${order.seller_id}`}>{order.sellers?.store_name || "—"}</Link> · Source: {show("source")}</p>
        <p>Buyer: {order.buyers?.display_name || "—"} · {order.buyers?.phone_e164 || "—"}</p>
        <p>Delivery: {show("recipient_name")} · {show("recipient_phone")} · {[order.delivery_address, order.delivery_area, order.delivery_city].filter(Boolean).join(", ") || "—"}</p>
        <p>Payment: {show("payment_method")} · {show("payment_status")}</p>
        <p>Subtotal {rupees(order.subtotal)} · Delivery {order.delivery_fee != null ? rupees(order.delivery_fee) : "—"} · Total {rupees(order.total)}</p>
        <p>Fee: {order.fee_amount != null ? `${rupees(order.fee_amount)} (${order.fee_status})` : "—"}{order.cancel_reason ? ` · Cancel reason: ${show("cancel_reason")}` : ""}</p>
      </section>
      <table className="admin-table">
        <tbody>{items.map((i, n) => <tr key={n}><td>{i.product_name}</td><td>× {i.quantity}</td><td>{rupees(i.unit_price)}</td><td>{rupees(i.line_total)}</td></tr>)}</tbody>
      </table>
      <div className="admin-row">
        {["placed", "confirmed", "shipped"].includes(order.status) ? (
          <ActionForm action={cancelOrder.bind(null, order.id)} submit="Cancel order" danger confirm="Cancel this order? The buyer and the store are told.">
            <input className="input" name="reason" maxLength={300} required placeholder="Reason (sent to both sides)" aria-label="Reason" />
          </ActionForm>
        ) : null}
        {order.status === "cancelled" && order.fee_status === "accrued" ? (
          <ActionForm action={reverseFee.bind(null, order.id)} submit="Reverse the fee">
            <input className="input" name="note" maxLength={300} required placeholder="Why the fee is reversed" aria-label="Note" />
          </ActionForm>
        ) : null}
      </div>
      {order.payment_method === "manual_transfer" ? (
        <section className="dashboard-card">
          <h2>Payment proofs</h2>
          {proofs.length ? (
            <ul className="proof-list">
              {proofs.map((p) => (
                <li key={p.id}>
                  {p.url ? (
                    <a href={p.url} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt="Payment proof" width={96} height={96} />
                    </a>
                  ) : <span className="muted">Image unavailable</span>}
                  <span>{p.status} · {p.source} · {formatDate(p.created_at)}{p.reason ? ` · store's reason: ${p.reason}` : ""}</span>
                </li>
              ))}
            </ul>
          ) : <p className="muted">No proof sent yet.</p>}
          <p className="muted">Links last 5 minutes; reload the page for fresh ones. At most 3 proofs per order.</p>
        </section>
      ) : null}
      {order.protection === "protected" ? <ProtectedOrderPanel order={order as never} ledger={ledger} returns={returns} /> : null}
      <h2>History</h2>
      <ol className="order-timeline">
        {events.map((e, n) => <li key={n}><strong>{e.to_status}</strong> · {formatDate(e.created_at)} · {e.actor}{e.note ? ` · ${e.note}` : ""}</li>)}
      </ol>
    </>
  );
}
