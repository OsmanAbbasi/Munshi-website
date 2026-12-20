import Link from "next/link";
import { adminPage } from "../../../../lib/admin/api";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate, rupees } from "../../../../lib/orders/text";
import ActionForm from "../../../components/admin/ActionForm";
import { REASON_LABELS } from "../../../components/reviews/FlagForm";
import { decideReviewDispute } from "../../actions";

type Side = { id: string; raised_by: string; reason: string; explanation: string | null; status: string; decision: string | null; created_at: string; evidence: string[] };
type History = { total: number; removed: number; recent: { id: string; reason: string; status: string; decision: string | null; created_at: string }[] };
type Detail = {
  dispute: { id: string; target_type: string; raised_by: string; reason: string; status: string; decision: string | null; admin_note: string | null; created_at: string; decided_at: string | null };
  review: { type: string; id: string; rating: number; comment: string | null; comment_hits: string[]; status: string; product_name: string | null; photos: string[]; created_at: string; edited_at: string | null } | null;
  reply: { id: string; body: string; status: string; created_at: string; edited_at: string | null } | null;
  notes: { body: string; created_at: string }[];
  order: { order_number: string; status: string; placed_at: string; delivered_at: string | null; total: number; payment_method: string; city: string | null; store_name: string | null; buyer_name: string | null;
    items: { product_name: string; quantity: number; line_total: number }[] } | null;
  sides: Side[];
  history: { buyer: History; seller: History };
};

function HistoryBox({ title, h }: { title: string; h: History }) {
  return (
    <div className="dashboard-card">
      <h3>{title}</h3>
      <p className="muted">{h.total} reports in their history (last 10 shown) · {h.removed} led to removal or hidden text</p>
      <ul>{h.recent.map((r) => <li key={r.id}>{formatDate(r.created_at)} · {REASON_LABELS[r.reason] || r.reason} · {r.status}{r.decision ? ` · ${r.decision}` : ""}</li>)}</ul>
    </div>
  );
}

// One review dispute: the review, the store's reply, the order, both sides' reports and
// evidence (links valid for 5 minutes), each person's dispute history, and the decision.
export default async function AdminReviewDispute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data, error } = await adminPage<Detail>("reviews/dispute", { dispute_id: id });
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const { dispute: d, review, reply, order } = data;
  const isReply = d.target_type === "reply";
  return (
    <>
      <p><Link href="/admin/reviews">← Review disputes</Link></p>
      <h1>{isReply ? "Reported reply" : "Reported review"} · {d.status}</h1>
      <p className="muted">Reported by the {d.raised_by === "seller" ? "store" : "buyer"} on {formatDate(d.created_at)} · {REASON_LABELS[d.reason] || d.reason}</p>

      {review ? (
        <section className="dashboard-card">
          <h2>{review.type === "product" ? `Product review: ${review.product_name}` : "Store review"} · {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</h2>
          <p>{review.comment ? `“${review.comment}”` : <span className="muted">No comment</span>}</p>
          {review.comment_hits?.length ? <p className="muted">Contact details hidden when posted: {review.comment_hits.join(", ")}</p> : null}
          <p className="muted">Status: {review.status} · posted {formatDate(review.created_at)}{review.edited_at ? ` · edited ${formatDate(review.edited_at)}` : ""}</p>
          {review.photos.length ? <div className="review-photos">{review.photos.map((src) => <a key={src} href={src} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="Review photo" width={88} height={88} />
          </a>)}</div> : null}
          {reply ? (
            <div className="review-reply">
              <strong>Store&rsquo;s reply ({reply.status})</strong>
              <p>{reply.body}</p>
            </div>
          ) : <p className="muted">No reply from the store.</p>}
          {data.notes.map((n) => <p key={n.created_at} className="review-note"><strong>Munshi note:</strong> {n.body}</p>)}
        </section>
      ) : null}

      {order ? (
        <section className="dashboard-card">
          <h2>Order {order.order_number}</h2>
          <p>{order.store_name} · buyer {order.buyer_name || "—"} · {order.city || "—"} · {order.payment_method}</p>
          <p className="muted">Placed {formatDate(order.placed_at)} · {order.status}{order.delivered_at ? ` (delivered ${formatDate(order.delivered_at)})` : ""} · total {rupees(order.total)}</p>
          <ul>{order.items.map((i, n) => <li key={n}>{i.product_name} × {i.quantity} · {rupees(i.line_total)}</li>)}</ul>
        </section>
      ) : null}

      <section className="dashboard-card">
        <h2>Both sides</h2>
        {data.sides.map((s) => (
          <div key={s.id} className="dispute-side">
            <h3>{s.raised_by === "seller" ? "Store" : "Buyer"} · {REASON_LABELS[s.reason] || s.reason} · {formatDate(s.created_at)} · {s.status}</h3>
            <p>{s.explanation || <span className="muted">No explanation</span>}</p>
            {s.evidence.length ? <p>Evidence: {s.evidence.map((url, i) => <a key={url} href={url} target="_blank" rel="noopener noreferrer">screenshot {i + 1}</a>).reduce<React.ReactNode[]>((a, el) => (a.length ? [...a, " · ", el] : [el]), [])}</p> : null}
          </div>
        ))}
      </section>

      <div className="admin-cards">
        <HistoryBox title="Buyer's reports" h={data.history.buyer} />
        <HistoryBox title="Store's reports" h={data.history.seller} />
      </div>

      {d.status === "open" ? (
        <section className="dashboard-card">
          <h2>Decide</h2>
          <ActionForm action={decideReviewDispute.bind(null, d.id)} submit="Decide" confirm="Apply this decision? Both sides will be told.">
            <label>Decision
              <select className="input" name="decision" defaultValue="keep">
                <option value="keep">Keep (no change)</option>
                {isReply ? <option value="remove_reply">Remove the reply</option> : (
                  <>
                    <option value="hide_text">Hide the comment (keep the stars)</option>
                    <option value="remove_review">Remove the review</option>
                  </>
                )}
              </select>
            </label>
            <label>Public note from Munshi (optional; with Keep or Hide)
              <textarea className="input" name="note" maxLength={500} rows={2} placeholder="Shown under the review, e.g. 'The store says this order was refunded.'" />
            </label>
          </ActionForm>
        </section>
      ) : (
        <p className="muted">Decided {d.decided_at ? formatDate(d.decided_at) : ""}: {d.decision}{d.admin_note ? ` · note: ${d.admin_note}` : ""}</p>
      )}
    </>
  );
}
