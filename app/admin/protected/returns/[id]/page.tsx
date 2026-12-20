import Link from "next/link";
import { adminPage } from "../../../../../lib/admin/api";
import { errorText } from "../../../../../lib/accounts/text";
import { formatDate, rupees } from "../../../../../lib/orders/text";
import { RETURN_REASONS, RETURN_STATUS, type OrderReturn } from "../../../../../lib/protected";
import ActionForm from "../../../../components/admin/ActionForm";
import { decideReturn } from "../../../actions";

type Detail = {
  return: OrderReturn & { seller_id?: string };
  order: { id: string; order_number: string; status: string; total: number; held_amount: number | null; refunded_amount: number; payout_status: string; release_at: string | null;
    courier: string | null; tracking_number: string | null; sellers?: { id: string; store_name: string } | null; buyers?: { id: string; display_name: string | null } | null } | null;
  events: { from_status: string | null; to_status: string; actor: string; note: string | null; created_at: string }[];
};

const OPEN = ["requested", "seller_accepted", "seller_rejected", "in_transit", "received_by_seller"];

// One return: both sides, photos (5-minute links), the timeline, and Munshi's final decision.
export default async function AdminReturn({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data, error } = await adminPage<Detail>("protected/return", { return_id: id });
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const r = data.return; const o = data.order;
  const left = o ? Number(o.held_amount || 0) - Number(o.refunded_amount || 0) : 0;
  return (
    <>
      <p><Link href="/admin/protected/returns">← Returns and refunds</Link></p>
      <h1>Return · {o ? <Link href={`/admin/orders/${o.id}#protected`}>{o.order_number}</Link> : "order"}</h1>
      <section className="dashboard-card">
        <p><strong>{RETURN_STATUS[r.status] || r.status}</strong> · {RETURN_REASONS[r.reason] || r.reason} · {formatDate(r.created_at)}</p>
        {o ? <p>Store: <Link href={`/admin/sellers/${o.sellers?.id}`}>{o.sellers?.store_name || "—"}</Link> · Buyer: {o.buyers ? <Link href={`/admin/buyers/${o.buyers.id}`}>{o.buyers.display_name || "—"}</Link> : "—"} · held {rupees(o.held_amount || 0)} · refunded {rupees(o.refunded_amount || 0)} · delivery {o.courier || ""} {o.tracking_number || ""}</p> : null}
        <p>{r.description}</p>
        {r.photos.length ? (
          <ul className="proof-list">
            {r.photos.map((url, i) => (
              <li key={i}>
                <a href={url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="Return photo" loading="lazy" width={120} height={120} />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        {r.seller_note ? <p><strong>Store:</strong> {r.seller_note}</p> : null}
        {r.return_address ? <p><strong>Return address:</strong> {r.return_address}</p> : null}
        {r.return_tracking ? <p><strong>Sent back:</strong> {r.return_courier} {r.return_tracking}</p> : null}
        {r.admin_note ? <p className="review-note"><strong>Decided:</strong> {r.admin_decision} · {r.admin_note}{r.refund_amount ? ` · ${rupees(r.refund_amount)}` : ""}</p> : null}
      </section>
      {OPEN.includes(r.status) ? (
        <section className="dashboard-card">
          <h2>Decide (final)</h2>
          <ActionForm action={decideReturn.bind(null, r.id)} submit="Decide" confirm="Apply this decision? It is final; send any refund before recording it.">
            <label>Decision
              <select className="input" name="decision" defaultValue={r.status === "received_by_seller" ? "refund_full" : "refund_full"}>
                <option value="refund_full">Refund in full ({rupees(left)})</option>
                <option value="refund_partial">Refund part</option>
                <option value="reject">Reject the return</option>
              </select>
            </label>
            <label>Amount (part refund only)<input className="input" name="amount" type="number" min={1} max={left} step={1} /></label>
            <label>Bank transaction reference (refunds)<input className="input" name="reference" maxLength={80} /></label>
            <label>Note to both sides<textarea className="input" name="note" rows={2} maxLength={500} required /></label>
          </ActionForm>
        </section>
      ) : null}
      <h2>Timeline</h2>
      <ol className="order-timeline">
        {data.events.map((e, n) => <li key={n}><strong>{RETURN_STATUS[e.to_status] || e.to_status}</strong> · {formatDate(e.created_at)} · {e.actor}{e.note ? ` · ${e.note}` : ""}</li>)}
      </ol>
    </>
  );
}
