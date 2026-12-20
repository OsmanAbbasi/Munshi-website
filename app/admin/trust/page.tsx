import Link from "next/link";
import { adminPage } from "../../../lib/admin/api";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";
import { BUSINESS_TYPES, criterionText, STRIKE_TEXT, type Progress } from "../../../lib/seller/trust";
import ActionForm from "../../components/admin/ActionForm";
import { verificationDecide } from "../actions";

type Queue = {
  requests: { id: string; seller_id: string; business_name: string; business_type: string; city: string; address: string; description: string; call_time: string | null;
    submitted_at: string; store_name: string | null; phone: string | null; store_since: string | null; progress: Progress | null }[];
  flagged: { id: string; store_name: string | null; status: string; strikes_12m: number; disputes_lost: number; removal_review_at: string }[];
  strikes: { id: string; seller_id: string; dispute_id: string; strike_number: number; consequence: string; public_note: string | null; created_at: string; store_name: string | null; order_number: string | null }[];
};

// Verification requests (identity check by WhatsApp video call), stores flagged
// after a 4th lost dispute in 12 months, and the latest strikes.
export default async function TrustQueue() {
  const { data, error } = await adminPage<Queue>("trust/queue");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  return (
    <>
      <h1>Verification and strikes</h1>
      <section className="dashboard-card">
        <h2>Verification requests ({data.requests.length})</h2>
        <p className="muted">Call the store on WhatsApp video. Look at the ID, the shop and the stock. Don&rsquo;t record ID numbers or keep copies; write only what you checked.</p>
        {data.requests.length ? data.requests.map((r) => (
          <article key={r.id} className="review-item">
            <p>
              <strong><Link href={`/admin/sellers/${r.seller_id}#trust`}>{r.store_name || "Store"}</Link></strong> · <strong>{r.phone || "no number"}</strong>
              {r.store_since ? <span className="muted"> · store since {formatDate(r.store_since)}</span> : null}
              <span className="muted"> · asked {formatDate(r.submitted_at)}</span>
            </p>
            <p>{r.business_name} · {BUSINESS_TYPES[r.business_type] || r.business_type} · {r.city}<br />{r.address}<br />{r.description}{r.call_time ? <><br />Best time: {r.call_time}</> : null}</p>
            {r.progress ? (
              <p className="muted">{r.progress.criteria.map((c) => `${c.met ? "✓" : "○"} ${criterionText(c).progress}`).join(" · ")}</p>
            ) : null}
            <div className="admin-row">
              <ActionForm action={verificationDecide.bind(null, r.seller_id, r.id, "checked")} submit="Mark identity checked (video call)"
                confirm="Record that you checked this store's ID, shop and stock on a WhatsApp video call?">
                <input className="input" name="note" maxLength={500} required placeholder="What you saw on the call (no ID numbers)" aria-label="Note" />
              </ActionForm>
              <ActionForm action={verificationDecide.bind(null, r.seller_id, r.id, "rejected")} submit="Reject" danger>
                <input className="input" name="note" maxLength={500} required placeholder="Why (sent to the store)" aria-label="Note" />
              </ActionForm>
            </div>
          </article>
        )) : <p className="muted">No requests waiting.</p>}
      </section>

      <section className="dashboard-card">
        <h2>Stores to review for removal ({data.flagged.length})</h2>
        <p className="muted">Flagged after a 4th dispute lost in 12 months. Open the store to ban it, or mark it reviewed to keep it.</p>
        {data.flagged.length ? (
          <table className="admin-table">
            <tbody>
              {data.flagged.map((s) => (
                <tr key={s.id}>
                  <td><Link href={`/admin/sellers/${s.id}#trust`}>{s.store_name || "Store"}</Link></td>
                  <td>{s.strikes_12m} in 12 months · {s.disputes_lost} in total</td>
                  <td>{s.status}</td>
                  <td>since {formatDate(s.removal_review_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted">None.</p>}
      </section>

      <section className="dashboard-card">
        <h2>Latest strikes</h2>
        {data.strikes.length ? (
          <table className="admin-table">
            <tbody>
              {data.strikes.map((s) => (
                <tr key={s.id}>
                  <td>{formatDate(s.created_at)}</td>
                  <td><Link href={`/admin/sellers/${s.seller_id}#trust`}>{s.store_name || "Store"}</Link></td>
                  <td>#{s.strike_number} · {STRIKE_TEXT[s.consequence] || s.consequence}</td>
                  <td><Link href={`/admin/disputes/${s.dispute_id}`}>{s.order_number || "dispute"}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted">No strikes yet.</p>}
      </section>
    </>
  );
}
