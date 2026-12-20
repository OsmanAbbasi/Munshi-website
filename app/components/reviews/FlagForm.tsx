"use client";
// Report a review (stores) or a store's reply (buyers) to Munshi. Nothing is hidden until Munshi decides.
import { useState } from "react";
import ReviewUpload, { type Uploaded } from "./ReviewUpload";
import { errorText } from "../../../lib/accounts/text";
import type { ReviewState } from "../../review-actions";

export const REASON_LABELS: Record<string, string> = {
  false_claim: "Not true / didn't happen",
  abusive: "Abusive or offensive",
  off_topic: "Not about this order",
  personal_info: "Shares personal details",
  wrong_order: "About a different order",
};

export default function FlagForm({ role, label, submit }: { role: "buyer" | "seller"; label: string; submit: (reason: string, explanation: string, evidence: string[]) => Promise<ReviewState> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("false_claim");
  const [explanation, setExplanation] = useState("");
  const [evidence, setEvidence] = useState<Uploaded[]>([]);
  const [state, setState] = useState<ReviewState & { working?: boolean }>({});
  if (state.done) return <p className="muted" role="status">Reported to Munshi. It stays visible until Munshi decides; both sides are told the outcome.</p>;
  if (!open) return <button type="button" className="text-link flag-link" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <form className="flag-form" onSubmit={async (event) => {
      event.preventDefault();
      setState({ working: true });
      setState(await submit(reason, explanation, evidence.map((e) => e.id)));
    }}>
      <label>Reason
        <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
          {Object.entries(REASON_LABELS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      </label>
      <label>Explain (optional)
        <textarea className="input" maxLength={1000} rows={3} value={explanation} onChange={(e) => setExplanation(e.target.value)} />
      </label>
      <ReviewUpload role={role} kind="evidence" files={evidence} onChange={setEvidence} label="Add evidence (screenshot)" />
      <p className="muted">Evidence is seen only by Munshi. Don&rsquo;t include passwords or card details.</p>
      <div className="flag-actions">
        <button className="btn btn-primary btn-sm" disabled={state.working}>{state.working ? "Sending…" : "Send report"}</button>
        <button type="button" className="text-link" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </form>
  );
}
