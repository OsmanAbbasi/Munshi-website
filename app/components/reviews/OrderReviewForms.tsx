"use client";
// "Rate your order": one form. The store, the delivery and every product must each
// get stars (comments are optional); up to 4 photos per product. Everything is saved together. Store,
// delivery and product ratings each keep their own averages. Buyers may edit for 30 days and report a
// store's reply. Comments are checked for phone numbers, emails, links and handles before they show.
import { useState } from "react";
import StarInput from "./StarInput";
import ReviewUpload, { type Uploaded } from "./ReviewUpload";
import FlagForm from "./FlagForm";
import Stars from "../Stars";
import { errorText } from "../../../lib/accounts/text";
import { flagReply, saveOrderReview, type ReviewState } from "../../review-actions";

type Reply = { id: string; body: string; dispute: { status: string; decision: string | null } | null } | null;
export type ReviewView = {
  id: string; rating: number; delivery_rating?: number | null; comment: string | null; status: string; source?: string; photos: string[]; editable: boolean;
  reply: Reply; notes: { body: string; created_at: string }[];
} | null;
export type OrderReview = {
  order: { id: string; order_number: string; store_name: string | null; status: string };
  can_review: boolean; own_store: boolean;
  seller_review: ReviewView;
  items: { id: string; product_name: string; quantity: number; review: ReviewView }[];
};

const DECISIONS: Record<string, string> = { keep: "Munshi kept the reply.", remove_reply: "Munshi removed the reply.", admin_note: "Munshi added a note." };

function Published({ review }: { review: NonNullable<ReviewView> }) {
  return (
    <div className="review-existing">
      {review.status === "removed" ? <p className="muted">Munshi removed this review.</p> : null}
      {review.status === "text_hidden" ? <p className="muted">Your comment was hidden by Munshi; the stars still count.</p> : null}
      {review.notes.map((n) => <p key={n.created_at} className="review-note"><strong>Note from Munshi:</strong> {n.body}</p>)}
      {review.reply ? (
        <div className="review-reply">
          <strong>Store&rsquo;s reply</strong>
          <p>{review.reply.body}</p>
          {review.reply.dispute ? (
            <p className="muted">{review.reply.dispute.status === "open" ? "You reported this reply. Munshi will decide soon." : DECISIONS[review.reply.dispute.decision || ""] || "Munshi has decided."}</p>
          ) : (
            <FlagForm role="buyer" label="Report this reply" submit={(reason, explanation, evidence) => flagReply(review.reply!.id, reason, explanation, evidence)} />
          )}
        </div>
      ) : null}
    </div>
  );
}

function ReadOnly({ title, review, delivery }: { title: string; review: NonNullable<ReviewView>; delivery?: boolean }) {
  return (
    <section className="dashboard-card review-block">
      <h2>{title}</h2>
      <p><Stars value={review.rating} /> {review.status === "visible" && review.comment ? <span>&ldquo;{review.comment}&rdquo;</span> : null}</p>
      {delivery && review.delivery_rating ? <p>Delivery: <Stars value={review.delivery_rating} /></p> : null}
      {review.photos.length ? (
        <div className="review-photos">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {review.photos.map((src) => <img key={src} src={src} alt="" width={64} height={64} />)}
        </div>
      ) : null}
      <Published review={review} />
    </section>
  );
}

export default function OrderReviewForms({ data }: { data: OrderReview }) {
  const store = data.order.store_name || "the store";
  const existing = data.seller_review;
  // The whole form can be (re)submitted while nothing in it is past its 30-day edit window or removed.
  const editable = data.can_review && [existing, ...data.items.map((i) => i.review)].every((r) => !r || (r.editable && r.status !== "removed"));
  const [storeRating, setStoreRating] = useState(existing?.rating || 0);
  const [deliveryRating, setDeliveryRating] = useState(existing?.delivery_rating || 0);
  const [storeComment, setStoreComment] = useState(existing?.status === "visible" ? existing.comment || "" : "");
  const [items, setItems] = useState(() => data.items.map((i) => ({
    id: i.id, rating: i.review?.rating || 0, comment: i.review?.status === "visible" ? i.review.comment || "" : "", photos: [] as Uploaded[],
  })));
  const [state, setState] = useState<ReviewState & { working?: boolean; missing?: boolean }>({});
  const setItem = (id: string, patch: Partial<(typeof items)[number]>) => setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  if (data.own_store) return <p className="muted">You can&rsquo;t review your own store.</p>;
  if (!editable) {
    if (!existing && !data.items.some((i) => i.review)) {
      return <p className="muted">{data.order.status === "delivered" ? "Reviews can be written within 60 days of delivery." : "You can rate this order once it is delivered."}</p>;
    }
    return (
      <>
        {existing ? <ReadOnly title={`${store}`} review={existing} delivery /> : null}
        {data.items.map((i) => (i.review ? <ReadOnly key={i.id} title={i.product_name} review={i.review} /> : null))}
        <p className="muted">Reviews can be changed for 30 days after posting.</p>
      </>
    );
  }

  const missing = !storeRating || !deliveryRating || items.some((i) => !i.rating);
  return (
    <form className="review-form" onSubmit={async (event) => {
      event.preventDefault();
      if (missing) return setState({ missing: true, error: "incomplete_review" });
      setState({ working: true });
      const result = await saveOrderReview(data.order.id, {
        storeRating, deliveryRating, storeComment,
        items: items.map((i) => ({ itemId: i.id, rating: i.rating, comment: i.comment, photoIds: i.photos.length ? i.photos.map((p) => p.id) : null })),
      });
      setState(result);
      if (result.done) setItems((list) => list.map((i) => ({ ...i, photos: [] })));
    }}>
      <p className="muted">Please rate all three: the store, the delivery and each product. Comments are optional.</p>

      <section className={`dashboard-card review-block${state.missing && !storeRating ? " needs-rating" : ""}`}>
        <h2>The store: {store}</h2>
        <StarInput name="store-rating" value={storeRating} onChange={setStoreRating} label="How was the store? (service, communication)" />
        <label>Comment about the store (optional)
          <textarea className="input" maxLength={1000} rows={3} value={storeComment} onChange={(e) => setStoreComment(e.target.value)} placeholder="How did the store treat you?" />
        </label>
        {existing ? <Published review={existing} /> : null}
      </section>

      <section className={`dashboard-card review-block${state.missing && !deliveryRating ? " needs-rating" : ""}`}>
        <h2>Delivery</h2>
        <StarInput name="delivery-rating" value={deliveryRating} onChange={setDeliveryRating} label="How was the delivery? (speed, packing, condition)" />
      </section>

      {data.items.map((item) => {
        const value = items.find((i) => i.id === item.id)!;
        return (
          <section key={item.id} className={`dashboard-card review-block${state.missing && !value.rating ? " needs-rating" : ""}`}>
            <h2>{item.product_name}{item.quantity > 1 ? ` × ${item.quantity}` : ""}</h2>
            <StarInput name={`item-${item.id}`} value={value.rating} onChange={(n) => setItem(item.id, { rating: n })} label="How is the product?" />
            <label>Comment about the product (optional)
              <textarea className="input" maxLength={1000} rows={3} value={value.comment} onChange={(e) => setItem(item.id, { comment: e.target.value })} placeholder="Quality, size, as described?" />
            </label>
            {item.review?.photos.length ? (
              <div className="review-photos">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {item.review.photos.map((src) => <img key={src} src={src} alt="" width={56} height={56} />)}
                <span className="muted">New photos replace these.</span>
              </div>
            ) : null}
            <ReviewUpload role="buyer" kind="photo" files={value.photos} onChange={(photos) => setItem(item.id, { photos })} label="Add a photo" />
            {item.review ? <Published review={item.review} /> : null}
          </section>
        );
      })}

      <button className="btn btn-primary" disabled={state.working}>{state.working ? "Saving…" : existing ? "Update my reviews" : "Post my reviews"}</button>
      {state.done ? <p className="muted" role="status">{state.hidden ? "Saved. Contact details were hidden: questions and orders go through Munshi." : "Saved. Thank you!"}</p> : null}
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      <p className="muted">Your review shows your first name and the first letter of your last name. Phone numbers, emails and links are hidden.</p>
    </form>
  );
}
