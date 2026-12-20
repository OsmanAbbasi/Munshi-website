"use client";
// A Munshi Protected order's returns on the buyer's and the store's order pages.
// Buyers: "Request a return" during the 3-day window (reason, description, up to 5 photos), then the
// courier and tracking number. Stores: accept with the return address, reject with a reason (Munshi then
// decides), and "Received" when the item is back. Munshi refunds; its decision is final.
import { useState } from "react";
import ReviewUpload, { type Uploaded } from "../reviews/ReviewUpload";
import { errorText } from "../../../lib/accounts/text";
import { COURIERS, formatDate, rupees } from "../../../lib/orders/text";
import { RETURN_REASONS, RETURN_STATUS, type OrderReturn } from "../../../lib/protected";
import { requestReturn, sellerReturnAction, shipReturn, type ReturnState } from "../../return-actions";

function useAction() {
  const [state, setState] = useState<ReturnState & { working?: boolean }>({});
  const run = async (fn: () => Promise<ReturnState>) => { setState({ working: true }); setState(await fn()); };
  return { state, run };
}

function RequestForm({ orderId, changeOfMind, closesAt }: { orderId: string; changeOfMind: boolean; closesAt: string }) {
  const reasons = Object.keys(RETURN_REASONS).filter((r) => r !== "change_of_mind" || changeOfMind);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(reasons[0]);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Uploaded[]>([]);
  const { state, run } = useAction();
  if (state.done) return <p className="muted" role="status">Return requested. The store answers here; Munshi keeps your payment until it is settled.</p>;
  if (!open) {
    return (
      <p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>Request a return</button>{" "}
        <span className="muted">Until {formatDate(closesAt)}</span>
      </p>
    );
  }
  return (
    <form className="flag-form" onSubmit={(e) => { e.preventDefault(); void run(() => requestReturn(orderId, reason, text, files.map((f) => f.id))); }}>
      <label>Why are you returning it?
        <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
          {reasons.map((r) => <option key={r} value={r}>{RETURN_REASONS[r]}</option>)}
        </select>
      </label>
      {!changeOfMind ? <p className="muted">This store doesn&rsquo;t accept change-of-mind returns.</p> : null}
      <label>What is wrong?
        <textarea className="input" rows={3} minLength={5} maxLength={1000} required value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <ReviewUpload role="buyer" kind="evidence" max={5} files={files} onChange={setFiles} label="Add a photo" />
      <div className="flag-actions">
        <button className="btn btn-primary btn-sm" disabled={state.working}>{state.working ? "Sending…" : "Send the return request"}</button>
        <button type="button" className="text-link" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </form>
  );
}

function ShipForm({ returnId }: { returnId: string }) {
  const [courier, setCourier] = useState(COURIERS[0]);
  const [other, setOther] = useState("");
  const [tracking, setTracking] = useState("");
  const { state, run } = useAction();
  if (state.done) return <p className="muted" role="status">Thank you. The store will confirm when it arrives.</p>;
  return (
    <form className="flag-form" onSubmit={(e) => { e.preventDefault(); void run(() => shipReturn(returnId, courier === "other" ? other : courier, tracking)); }}>
      <label>Courier
        <select className="input" value={courier} onChange={(e) => setCourier(e.target.value)}>
          {COURIERS.map((c) => <option key={c}>{c}</option>)}
          <option value="other">Other</option>
        </select>
      </label>
      {courier === "other" ? <label>Courier name<input className="input" maxLength={40} required value={other} onChange={(e) => setOther(e.target.value)} /></label> : null}
      <label>Tracking number<input className="input" maxLength={40} required value={tracking} onChange={(e) => setTracking(e.target.value)} /></label>
      <button className="btn btn-primary btn-sm" disabled={state.working}>I sent it back</button>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </form>
  );
}

function StoreForms({ r }: { r: OrderReturn }) {
  const [address, setAddress] = useState("");
  const [reason, setReason] = useState("");
  const { state, run } = useAction();
  if (state.done) return <p className="muted" role="status">Saved. The buyer is told.</p>;
  return (
    <div className="return-store-actions">
      {r.status === "requested" ? (
        <>
          <form className="flag-form" onSubmit={(e) => { e.preventDefault(); void run(() => sellerReturnAction(r.id, "accept", address)); }}>
            <label>Accept: where should the buyer send it? (your store&rsquo;s address, no phone numbers)
              <input className="input" minLength={5} maxLength={300} required value={address} onChange={(e) => setAddress(e.target.value)} />
            </label>
            <button className="btn btn-primary btn-sm" disabled={state.working}>Accept the return</button>
          </form>
          <form className="flag-form" onSubmit={(e) => { e.preventDefault(); void run(() => sellerReturnAction(r.id, "reject", reason)); }}>
            <label>Or reject it (Munshi then looks at both sides and decides)
              <input className="input" maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why" />
            </label>
            <button className="btn btn-ghost btn-sm danger" disabled={state.working}>Reject</button>
          </form>
        </>
      ) : null}
      {["seller_accepted", "in_transit"].includes(r.status) ? (
        <button type="button" className="btn btn-primary btn-sm" disabled={state.working} onClick={() => void run(() => sellerReturnAction(r.id, "received", ""))}>
          I received the item back
        </button>
      ) : null}
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </div>
  );
}

export default function Returns({ role, orderId, returns, windowOpen, closesAt, changeOfMind }: {
  role: "buyer" | "seller"; orderId: string; returns: OrderReturn[]; windowOpen: boolean; closesAt: string | null; changeOfMind: boolean;
}) {
  const open = returns.find((r) => ["requested", "seller_accepted", "seller_rejected", "in_transit", "received_by_seller"].includes(r.status));
  if (!returns.length && !(role === "buyer" && windowOpen)) return null;
  return (
    <section className="dashboard-card returns-card">
      <h2>Returns</h2>
      {returns.map((r) => (
        <article key={r.id} className="return-item">
          <p><strong>{RETURN_STATUS[r.status] || r.status}</strong> · {RETURN_REASONS[r.reason] || r.reason} · {formatDate(r.created_at)}</p>
          <p className="muted">{r.description}</p>
          {r.photos.length ? (
            <ul className="proof-list">
              {r.photos.map((url, i) => (
                <li key={i}>
                  <a href={url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Return photo" loading="lazy" width={96} height={96} />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          {r.return_address ? <p><strong>Return address:</strong> {r.return_address}</p> : null}
          {r.seller_note ? <p><strong>Store:</strong> {r.seller_note}</p> : null}
          {r.return_tracking ? <p><strong>Sent back:</strong> {r.return_courier} {r.return_tracking}</p> : null}
          {r.admin_note ? <p className="review-note"><strong>Munshi:</strong> {r.admin_note}{r.refund_amount ? ` · refunded ${rupees(r.refund_amount)}` : ""}</p> : null}
          {role === "buyer" && r.status === "seller_accepted" ? <ShipForm returnId={r.id} /> : null}
          {role === "seller" ? <StoreForms r={r} /> : null}
        </article>
      ))}
      {role === "buyer" && windowOpen && !open && closesAt ? <RequestForm orderId={orderId} changeOfMind={changeOfMind} closesAt={closesAt} /> : null}
    </section>
  );
}
