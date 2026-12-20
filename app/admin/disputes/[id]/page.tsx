import Link from "next/link";
import { adminPage } from "../../../../lib/admin/api";
import { errorText } from "../../../../lib/accounts/text";
import { DISPUTE_DECISIONS, DISPUTE_REASONS, formatDate, rupees, trackingText } from "../../../../lib/orders/text";
import ActionForm from "../../../components/admin/ActionForm";
import { decideOrderDispute, addStrike } from "../../actions";
import { STRIKE_TEXT } from "../../../../lib/seller/trust";

type History = { id: string; kind: string; reason: string; status: string; decision: string | null; created_at: string }[];
type Person = { id: string; name: string | null; phone: string | null; since: string; orders: number | null; disputes: History; city?: string | null; status?: string };
type Detail = {
  dispute: { id: string; kind: string; raised_by: string; reason: string; explanation: string | null; evidence: string[]; response: string | null; response_evidence: string[];
    responded_at: string | null; status: string; decision: string | null; admin_note: string | null; created_at: string; decided_at: string | null };
  order: Record<string, unknown> & { id: string; order_number: string; status: string; total: number; payment_method: string; payment_status: string;
    delivery_method: string | null; courier: string | null; tracking_number: string | null; received_at: string | null; delivered_at: string | null; delivery_city: string | null };
  items: { product_name: string; quantity: number; unit_price: number; line_total: number }[];
  events: { to_status: string; actor: string; note: string | null; created_at: string }[];
  proofs: { id: string; status: string; reason: string | null; created_at: string; url: string | null }[];
  other_disputes: { id: string; kind: string; raised_by: string; reason: string; status: string; decision: string | null }[];
  buyer: Person | null; seller: Person | null; decisions: string[];
  // The strike this dispute added, if any.
  strike?: { strike_number: number; consequence: string; public_note: string | null; created_at: string } | null;
};

const Links = ({ urls, label }: { urls: string[]; label: string }) => urls.length
  ? <p>{label}: {urls.map((u, i) => <span key={u}>{i ? " · " : ""}<a href={u} target="_blank" rel="noopener noreferrer">screenshot {i + 1}</a></span>)}</p> : null;

function PersonCard({ title, p, link }: { title: string; p: Person | null; link?: string }) {
  if (!p) return null;
  return (
    <div className="dashboard-card">
      <h3>{title}: {link ? <Link href={link}>{p.name || "—"}</Link> : p.name || "—"}</h3>
      <p><strong>{p.phone || "no number"}</strong>{p.city ? ` · ${p.city}` : ""}{p.status ? ` · ${p.status}` : ""}</p>
      <p className="muted">Since {formatDate(p.since)} · {p.orders ?? "?"} orders · {p.disputes.length} disputes raised (last 10)</p>
      <ul>{p.disputes.map((d) => <li key={d.id}>{formatDate(d.created_at)} · {d.kind} · {DISPUTE_REASONS[d.reason] || d.reason} · {d.status}{d.decision ? ` · ${d.decision}` : ""}</li>)}</ul>
    </div>
  );
}

// One order dispute: the order, both accounts with their numbers and histories, both sides,
// evidence and payment proofs (links valid for 5 minutes), and Munshi's final decision (audited).
export default async function AdminDispute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data, error } = await adminPage<Detail>("order-disputes/get", { dispute_id: id });
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const { dispute: d, order: o } = data;
  const raiser = d.raised_by === "buyer" ? "Buyer" : "Store";
  const other = d.raised_by === "buyer" ? "Store" : "Buyer";
  return (
    <>
      <p><Link href="/admin/disputes">← Order disputes</Link></p>
      <h1>{d.kind === "delivery" ? "Delivery" : "Payment"} dispute · {o.order_number} · {d.status}</h1>

      <section className="dashboard-card">
        <h2>Order <Link href={`/admin/orders/${o.id}`}>{o.order_number}</Link></h2>
        <p>Status {o.status}{o.received_at ? ` · received ${formatDate(o.received_at)}` : o.delivered_at ? ` · store marked delivered ${formatDate(o.delivered_at)}` : ""} · total {rupees(o.total)} · {o.payment_method} ({o.payment_status}) · {o.delivery_city || "—"}</p>
        <p><strong>Delivery:</strong> {trackingText(o) || <span className="form-error">no tracking given</span>}</p>
        <ul>{data.items.map((i, n) => <li key={n}>{i.product_name} × {i.quantity} · {rupees(i.line_total)}</li>)}</ul>
        {data.proofs.length ? (
          <div className="admin-review-photos">
            {data.proofs.map((p) => p.url ? (
              <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Payment proof (${p.status})`} width={96} height={96} />
              </a>
            ) : null)}
          </div>
        ) : null}
        <details><summary>History ({data.events.length})</summary>
          <ol className="order-timeline">{data.events.map((e, n) => <li key={n}>{e.to_status} · {formatDate(e.created_at)} · {e.actor}{e.note ? ` · ${e.note}` : ""}</li>)}</ol>
        </details>
      </section>

      <section className="dashboard-card">
        <h2>Both sides</h2>
        <div className="dispute-side">
          <h3>{raiser}: {DISPUTE_REASONS[d.reason] || d.reason} · {formatDate(d.created_at)}</h3>
          <p>{d.explanation || <span className="muted">No explanation</span>}</p>
          <Links urls={d.evidence} label="Evidence" />
        </div>
        <div className="dispute-side">
          <h3>{other}{d.responded_at ? ` · ${formatDate(d.responded_at)}` : ""}</h3>
          <p>{d.response || <span className="muted">No answer yet</span>}</p>
          <Links urls={d.response_evidence} label="Evidence" />
        </div>
        {data.other_disputes.length ? <p className="muted">Other disputes on this order: {data.other_disputes.map((x) => `${x.kind} (${x.status}${x.decision ? `, ${x.decision}` : ""})`).join(", ")}</p> : null}
      </section>

      <div className="admin-cards">
        <PersonCard title="Buyer" p={data.buyer} link={data.buyer ? `/admin/buyers/${data.buyer.id}#account-actions` : undefined} />
        <PersonCard title="Store" p={data.seller} link={data.seller ? `/admin/sellers/${data.seller.id}#account-actions` : undefined} />
      </div>

      {d.status === "open" ? (
        <section className="dashboard-card">
          <h2>Decide (final)</h2>
          <ActionForm action={decideOrderDispute.bind(null, d.id)} submit="Decide" confirm="Apply this decision? It is final and both sides will be told.">
            <label>Decision
              <select className="input" name="decision" defaultValue="no_change">
                {data.decisions.map((x) => <option key={x} value={x}>{DISPUTE_DECISIONS[x]}</option>)}
              </select>
            </label>
            <label>Note to both sides (required for &ldquo;not delivered&rdquo; and &ldquo;not accepted&rdquo;)
              <textarea className="input" name="note" maxLength={500} rows={2} />
            </label>
            <label className="check-row">
              <input type="checkbox" name="against_store" /> The store was at fault: add a strike
            </label>
            <label>Public Munshi note on the store page (optional; a plain default otherwise)
              <input className="input" name="public_note" maxLength={300} />
            </label>
          </ActionForm>
          <p className="muted">Strikes count for 12 months: 1st a warning and public note, 2nd lower ranking, 3rd a 7-day suspension, 4th a removal review. Never for &ldquo;received&rdquo; or &ldquo;not accepted&rdquo;.</p>
          <p className="muted">&ldquo;Not delivered&rdquo; cancels the order: stock goes back and the order fee is reversed.</p>
        </section>
      ) : (
        <>
          <p className="review-note"><strong>Decided {d.decided_at ? formatDate(d.decided_at) : ""}:</strong> {DISPUTE_DECISIONS[d.decision || ""] || d.decision}{d.admin_note ? ` · ${d.admin_note}` : ""}</p>
          {data.strike ? (
            <p className="review-note"><strong>Strike #{data.strike.strike_number}</strong> against the store: {STRIKE_TEXT[data.strike.consequence] || data.strike.consequence}{data.strike.public_note ? ` · ${data.strike.public_note}` : ""}</p>
          ) : (d.kind === "delivery" && d.decision !== "received") || (d.kind === "payment" && d.decision !== "mark_unpaid") ? (
            <ActionForm action={addStrike.bind(null, d.id)} submit="Add a strike against the store" danger
              confirm="Record a strike against the store for this dispute? The store is told, and strikes count for 12 months.">
              <input className="input" name="public_note" maxLength={300} placeholder="Public Munshi note (optional)" aria-label="Public note" />
            </ActionForm>
          ) : null}
        </>
      )}
    </>
  );
}
