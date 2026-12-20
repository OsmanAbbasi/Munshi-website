"use client";
// An order's disputes on the buyer's order page and the store's order page. Buyers raise
// delivery disputes; stores raise payment disputes on transfer orders; the other side adds its side
// once. Up to 3 evidence screenshots, seen by Munshi only. Munshi's decision is final.
import { useState } from "react";
import ReviewUpload, { type Uploaded } from "../reviews/ReviewUpload";
import { errorText } from "../../../lib/accounts/text";
import type { OrderDispute } from "../../../lib/orders/api";
import { DELIVERY_REASONS, DISPUTE_DECISIONS, DISPUTE_REASONS, PAYMENT_REASONS, formatDate } from "../../../lib/orders/text";
import { markReceived, openDispute, respondDispute, type DisputeState } from "../../order-dispute-actions";

function Evidence({ role, files, onChange }: { role: "buyer" | "seller"; files: Uploaded[]; onChange: (f: Uploaded[]) => void }) {
  return (
    <>
      <ReviewUpload role={role} kind="evidence" files={files} onChange={onChange} label="Add a screenshot or photo" />
      <p className="muted">Seen by Munshi only. Never include passwords, PINs or card details.</p>
    </>
  );
}

function RaiseForm({ role, orderId }: { role: "buyer" | "seller"; orderId: string }) {
  const reasons = role === "buyer" ? DELIVERY_REASONS : PAYMENT_REASONS;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(reasons[0]);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Uploaded[]>([]);
  const [state, setState] = useState<DisputeState & { working?: boolean }>({});
  if (state.done) return <p className="muted" role="status">Sent to Munshi. The other side can add their side; Munshi decides and both of you are told.</p>;
  if (!open) return <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>{role === "buyer" ? "Raise a dispute" : "Report a payment problem to Munshi"}</button>;
  return (
    <form className="flag-form" onSubmit={async (e) => { e.preventDefault(); setState({ working: true }); setState(await openDispute(role, orderId, reason, text, files.map((f) => f.id))); }}>
      <label>What happened?
        <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
          {reasons.map((r) => <option key={r} value={r}>{DISPUTE_REASONS[r]}</option>)}
        </select>
      </label>
      <label>Explain (optional)
        <textarea className="input" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <Evidence role={role} files={files} onChange={setFiles} />
      <div className="flag-actions">
        <button className="btn btn-primary btn-sm" disabled={state.working}>{state.working ? "Sending…" : "Send to Munshi"}</button>
        <button type="button" className="text-link" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </form>
  );
}

function RespondForm({ role, dispute }: { role: "buyer" | "seller"; dispute: OrderDispute }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Uploaded[]>([]);
  const [state, setState] = useState<DisputeState & { working?: boolean }>({});
  if (state.done) return <p className="muted" role="status">Your side was sent to Munshi.</p>;
  return (
    <form className="flag-form" onSubmit={async (e) => { e.preventDefault(); setState({ working: true }); setState(await respondDispute(role, dispute.id, text, files.map((f) => f.id))); }}>
      <label>Your side
        <textarea className="input" rows={3} maxLength={1000} required value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <Evidence role={role} files={files} onChange={setFiles} />
      <button className="btn btn-primary btn-sm" disabled={state.working || !text.trim()}>{state.working ? "Sending…" : "Send my side"}</button>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </form>
  );
}

export function ReceivedButton({ orderId }: { orderId: string }) {
  const [state, setState] = useState<DisputeState & { working?: boolean }>({});
  return (
    <div className="received-box">
      <button type="button" className="btn btn-primary btn-sm" disabled={state.working || state.done}
        onClick={async () => { if (!window.confirm("Confirm you received this order? This completes it.")) return; setState({ working: true }); setState(await markReceived(orderId)); }}>
        {state.done ? "Thank you!" : state.working ? "Saving…" : "I received my order"}
      </button>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </div>
  );
}

export default function OrderDisputes({ role, orderId, disputes, canRaise }: { role: "buyer" | "seller"; orderId: string; disputes: OrderDispute[]; canRaise: boolean }) {
  const mine = role === "buyer" ? "delivery" : "payment";
  const openOfMine = disputes.some((d) => d.kind === mine && d.status === "open");
  if (!disputes.length && !canRaise) return null;
  return (
    <section className="dashboard-card order-disputes">
      <h2>Disputes</h2>
      {disputes.map((d) => (
        <div key={d.id} className="dispute-side">
          <h3>{d.kind === "delivery" ? "Delivery" : "Payment"}: {DISPUTE_REASONS[d.reason] || d.reason} · {d.raised_by === role ? "raised by you" : `raised by the ${d.raised_by === "buyer" ? "buyer" : "store"}`} · {formatDate(d.created_at)}</h3>
          {d.explanation ? <p>{d.explanation}</p> : null}
          {d.response ? <p className="review-reply"><strong>{d.raised_by === role ? "Their side" : "Your side"}:</strong> {d.response}</p> : null}
          {d.status === "resolved" ? (
            <p className="review-note"><strong>Munshi&rsquo;s decision (final):</strong> {DISPUTE_DECISIONS[d.decision || ""] || d.decision}{d.admin_note ? ` ${d.admin_note}` : ""}</p>
          ) : d.raised_by !== role && !d.responded_at ? (
            <RespondForm role={role} dispute={d} />
          ) : (
            <p className="muted">Munshi will decide soon. Both of you will be told.</p>
          )}
        </div>
      ))}
      {canRaise && !openOfMine ? <RaiseForm role={role} orderId={orderId} /> : null}
    </section>
  );
}
