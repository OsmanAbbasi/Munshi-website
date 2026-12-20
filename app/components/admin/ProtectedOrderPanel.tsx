// A Munshi Protected order on the admin order page: confirm the payment (bank
// reference), ask for a new proof, refund, the returns and the order's money trail (append-only ledger).
import Link from "next/link";
import ActionForm from "./ActionForm";
import { confirmProtectedPayment, refundProtected, rejectProtectedProof } from "../../admin/actions";
import { formatDate, rupees } from "../../../lib/orders/text";
import { PAYOUT_STATUS, RETURN_REASONS, RETURN_STATUS, type OrderReturn } from "../../../lib/protected";

export type LedgerRow = { id: number; type: string; amount: number | string; reference: string | null; note: string | null; created_at: string };

export const LEDGER_TYPES: Record<string, string> = {
  buyer_payment_received: "Buyer payment received", held: "Held", released_to_seller: "Released to store",
  refunded_to_buyer: "Refunded to buyer", fee_deducted: "Fee deducted", adjustment: "Adjustment",
};

export default function ProtectedOrderPanel({ order, ledger, returns }: {
  order: { id: string; status: string; payout_status?: string; payment_status?: string; total: number; held_amount?: number | string | null; refunded_amount?: number | string | null; release_at?: string | null };
  ledger: LedgerRow[]; returns: OrderReturn[];
}) {
  const left = Number(order.held_amount || 0) - Number(order.refunded_amount || 0);
  const awaiting = order.payout_status === "awaiting_payment" && ["confirmed", "shipped", "delivered"].includes(order.status);
  return (
    <section className="dashboard-card protection-panel" id="protected">
      <h2>Munshi Protected · {PAYOUT_STATUS[order.payout_status || ""] || order.payout_status}</h2>
      <p>Held: {rupees(order.held_amount || 0)} · refunded: {rupees(order.refunded_amount || 0)}{order.release_at ? ` · return window ends ${formatDate(order.release_at)}` : ""}</p>
      {awaiting ? (
        <div className="admin-row">
          <ActionForm action={confirmProtectedPayment.bind(null, order.id)} submit="Confirm payment received"
            confirm={`Confirm Munshi received ${rupees(order.total)} in its account? The store is told to ship.`}>
            <input className="input" name="reference" required minLength={2} maxLength={80} placeholder="Bank transaction reference" aria-label="Bank reference" />
          </ActionForm>
          {order.payment_status === "proof_submitted" ? (
            <ActionForm action={rejectProtectedProof.bind(null, order.id)} submit="Ask for a new proof" danger>
              <input className="input" name="reason" required maxLength={300} placeholder="Why (sent to the buyer)" aria-label="Reason" />
            </ActionForm>
          ) : null}
        </div>
      ) : null}
      {left > 0 && ["held", "ready", "refund_due", "partially_refunded"].includes(order.payout_status || "") ? (
        <ActionForm action={refundProtected.bind(null, order.id)} submit="Record a refund" danger
          confirm="Record a refund to the buyer? Send the money first; this records it with the bank reference.">
          <input className="input" name="amount" type="number" min={1} max={left} step={1} required defaultValue={order.payout_status === "refund_due" ? left : undefined} placeholder={`Up to ${left}`} aria-label="Amount" />
          <input className="input" name="reference" required minLength={2} maxLength={80} placeholder="Bank transaction reference" aria-label="Bank reference" />
          <input className="input" name="note" maxLength={300} placeholder="Note (optional)" aria-label="Note" />
        </ActionForm>
      ) : null}
      {returns.length ? (
        <>
          <h3>Returns</h3>
          <ul>
            {returns.map((r) => (
              <li key={r.id}><Link href={`/admin/protected/returns/${r.id}`}>{RETURN_STATUS[r.status] || r.status}</Link> · {RETURN_REASONS[r.reason] || r.reason} · {formatDate(r.created_at)}</li>
            ))}
          </ul>
        </>
      ) : null}
      <h3>Money trail</h3>
      {ledger.length ? (
        <table className="admin-table">
          <tbody>
            {ledger.map((l) => (
              <tr key={l.id}><td>{formatDate(l.created_at)}</td><td>{LEDGER_TYPES[l.type] || l.type}</td><td>{rupees(l.amount)}</td><td>{l.reference || ""}</td><td>{l.note || ""}</td></tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted">Nothing received yet.</p>}
    </section>
  );
}
