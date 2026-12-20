"use client";
// One review in the store's Reviews tab: one public reply (editable), and "Report to
// Munshi" for a review the store thinks is false, abusive or about another order.
import { useState } from "react";
import Stars from "../Stars";
import FlagForm, { REASON_LABELS } from "./FlagForm";
import { errorText } from "../../../lib/accounts/text";
import { flagReview, replyToReview, type ReviewState } from "../../review-actions";

export type SellerReview = {
  type: "seller" | "product"; id: string; rating: number; comment: string | null; text_hidden: boolean;
  product_id: string | null; product_name: string | null; photos: string[]; order_number: string | null; buyer_name: string | null;
  source: string; created_at: string; edited_at: string | null; new: boolean;
  reply: { id: string; body: string; status: string; edited_at: string | null } | null;
  notes: { body: string; created_at: string }[];
  dispute: { status: string; reason: string; decision: string | null; admin_note: string | null } | null;
};

const DECISIONS: Record<string, string> = {
  keep: "Munshi kept the review.", remove_review: "Munshi removed the review.", hide_text: "Munshi hid the comment (the stars still count).",
  admin_note: "Munshi added a public note.",
};
const date = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });

export default function SellerReviewItem({ review, suspended }: { review: SellerReview; suspended: boolean }) {
  const [editing, setEditing] = useState(!review.reply);
  const [text, setText] = useState(review.reply?.body || "");
  const [state, setState] = useState<ReviewState & { working?: boolean }>({});
  return (
    <li className={`review-item dashboard-card${review.new ? " is-new" : ""}`}>
      <div className="review-meta">
        <Stars value={review.rating} />
        <strong>{review.buyer_name || "Buyer"}</strong>
        <span className="muted">{date(review.created_at)}{review.edited_at ? " · edited" : ""}{review.order_number ? ` · ${review.order_number}` : ""}{review.source === "whatsapp" ? " · via WhatsApp" : ""}</span>
        {review.new ? <span className="nav-badge">New</span> : null}
      </div>
      <p className="review-product muted">{review.type === "product" ? `Product: ${review.product_name}` : "Store rating"}</p>
      {review.comment ? <p className="review-comment">{review.comment}</p> : null}
      {review.text_hidden ? <p className="muted">The comment was hidden by Munshi. The stars still count.</p> : null}
      {review.photos.length ? (
        <div className="review-photos">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {review.photos.map((src) => <a key={src} href={src} target="_blank" rel="noopener noreferrer"><img src={src} alt="Buyer's photo" width={64} height={64} /></a>)}
        </div>
      ) : null}
      {review.notes.map((n) => <p key={n.created_at} className="review-note"><strong>Note from Munshi:</strong> {n.body}</p>)}

      {review.reply?.status === "removed" ? (
        <p className="muted">Munshi removed your reply to this review.</p>
      ) : editing && !suspended ? (
        <form className="review-editor" onSubmit={async (event) => {
          event.preventDefault();
          setState({ working: true });
          const result = await replyToReview(review.type, review.id, text);
          setState(result);
          if (result.done) setEditing(false);
        }}>
          <label>{review.reply ? "Edit your public reply" : "Reply publicly"}
            <textarea className="input" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Thank the buyer, or explain what happened. Don't share phone numbers or links." />
          </label>
          <div className="flag-actions">
            <button className="btn btn-primary btn-sm" disabled={state.working || !text.trim()}>{state.working ? "Saving…" : "Post reply"}</button>
            {review.reply ? <button type="button" className="text-link" onClick={() => setEditing(false)}>Cancel</button> : null}
          </div>
          {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
        </form>
      ) : review.reply ? (
        <div className="review-reply">
          <strong>Your reply</strong>
          <p>{state.done ? text : review.reply.body}</p>
          {state.hidden ? <p className="muted">Contact details were hidden: buyers reach you through Munshi.</p> : null}
          {!suspended ? <button type="button" className="text-link" onClick={() => setEditing(true)}>Edit reply</button> : null}
        </div>
      ) : null}

      {review.dispute ? (
        <p className="muted dispute-status">
          {review.dispute.status === "open"
            ? `You reported this review (${REASON_LABELS[review.dispute.reason] || review.dispute.reason}). It stays visible until Munshi decides.`
            : DECISIONS[review.dispute.decision || ""] || "Munshi has decided on your report."}
          {review.dispute.admin_note ? ` Munshi's note: ${review.dispute.admin_note}` : ""}
        </p>
      ) : !suspended ? (
        <FlagForm role="seller" label="Report to Munshi" submit={(reason, explanation, evidence) => flagReview(review.type, review.id, reason, explanation, evidence)} />
      ) : null}
    </li>
  );
}
