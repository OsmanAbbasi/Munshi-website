import Link from "next/link";
import { adminPage } from "../../../../lib/admin/api";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate, rupees } from "../../../../lib/orders/text";
import ActionForm from "../../../components/admin/ActionForm";
import { confirmProtectedPayment, rejectProtectedProof } from "../../actions";

type Queue = { orders: { id: string; order_number: string; status: string; total: number; payment_status: string; confirmed_at: string | null; store_name: string | null; buyer_name: string | null;
  proofs: { id: string; status: string; reason: string | null; created_at: string; url: string | null }[] }[] };

// Protected orders the store confirmed, waiting for Munshi to confirm the buyer's payment.
export default async function PaymentsToConfirm() {
  const { data, error } = await adminPage<Queue>("protected/payments");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  return (
    <>
      <p><Link href="/admin/protected">← Munshi Protected</Link></p>
      <h1>Payments to confirm ({data.orders.length})</h1>
      <p className="muted">Check Munshi&rsquo;s bank account for the amount, then confirm with the bank reference. The store is told to ship only after that.</p>
      {data.orders.length ? data.orders.map((o) => (
        <article key={o.id} className="dashboard-card">
          <p><strong><Link href={`/admin/orders/${o.id}#protected`}>{o.order_number}</Link></strong> · {rupees(o.total)} · {o.store_name || "—"} · buyer {o.buyer_name || "—"} · confirmed {o.confirmed_at ? formatDate(o.confirmed_at) : "—"}</p>
          <p>{o.payment_status === "proof_submitted" ? "Proof sent" : "No proof yet"}</p>
          {o.proofs.length ? (
            <ul className="proof-list">
              {o.proofs.map((p) => (
                <li key={p.id}>
                  {p.url ? (
                    <a href={p.url} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt="Payment proof" loading="lazy" width={96} height={96} />
                    </a>
                  ) : null}
                  <span>{p.status} · {formatDate(p.created_at)}{p.reason ? ` · ${p.reason}` : ""}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="admin-row">
            <ActionForm action={confirmProtectedPayment.bind(null, o.id)} submit="Confirm payment received" confirm={`Confirm Munshi received ${rupees(o.total)}?`}>
              <input className="input" name="reference" required minLength={2} maxLength={80} placeholder="Bank transaction reference" aria-label="Bank reference" />
            </ActionForm>
            {o.payment_status === "proof_submitted" ? (
              <ActionForm action={rejectProtectedProof.bind(null, o.id)} submit="Ask for a new proof" danger>
                <input className="input" name="reason" required maxLength={300} placeholder="Why (sent to the buyer)" aria-label="Reason" />
              </ActionForm>
            ) : null}
          </div>
        </article>
      )) : <p className="muted">Nothing to confirm.</p>}
      <p className="muted">Proof links last 5 minutes; reload for fresh ones.</p>
    </>
  );
}
