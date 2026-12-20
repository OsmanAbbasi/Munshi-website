// Public reviews: stars, the filtered comment (or a note that Munshi hid it), short
// buyer names, the store's reply and any public Munshi note.
import Stars from "./Stars";
import type { PublicReview, StoreRating } from "../../lib/reviews";
import { NEW_SELLER_BELOW } from "../../lib/reviews";

const date = (value: string) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });
};

export function RatingSummary({ rating, title = "Ratings and reviews" }: { rating: StoreRating | null; title?: string }) {
  if (!rating) {
    return (
      <div className="rating-summary">
        <h2>{title}</h2>
        <p className="muted">New seller: no ratings yet.</p>
      </div>
    );
  }
  const isNew = rating.count < NEW_SELLER_BELOW;
  const max = Math.max(1, ...rating.stars);
  return (
    <div className="rating-summary">
      <h2>{title}</h2>
      <div className="rating-headline">
        {isNew ? <strong className="rating-new">New seller</strong> : <strong className="rating-positive">{rating.positivePct}% positive</strong>}
        <span className="rating-average"><Stars value={rating.average} size={18} /> {rating.average.toFixed(1)} out of 5</span>
        <span className="muted">{rating.count} {rating.count === 1 ? "rating" : "ratings"}</span>
        {rating.delivery ? (
          <span className="rating-delivery">Delivery: <Stars value={rating.delivery.average} /> {rating.delivery.average.toFixed(1)} <span className="muted">({rating.delivery.count})</span></span>
        ) : null}
      </div>
      <ol className="rating-bars" aria-label="Ratings by stars">
        {rating.stars.map((n, i) => (
          <li key={i}>
            <span>{5 - i} ★</span>
            <span className="rating-bar" aria-hidden="true"><span style={{ width: `${(n / max) * 100}%` }} /></span>
            <span className="muted">{n}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function ReviewList({ reviews, empty = "No reviews yet." }: { reviews: PublicReview[]; empty?: string }) {
  if (!reviews.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="review-list">
      {reviews.map((r) => (
        <li key={r.id} className="review-item">
          <div className="review-meta">
            <Stars value={r.rating} />
            <strong>{r.buyerName}</strong>
            <span className="muted">{date(r.createdAt)}{r.edited ? " · edited" : ""}</span>
          </div>
          {r.deliveryRating ? <p className="review-product muted">Delivery: <Stars value={r.deliveryRating} size={12} /></p> : null}
          {r.productName ? <p className="review-product muted">{r.productName}</p> : null}
          {r.comment ? <p className="review-comment">{r.comment}</p> : null}
          {r.textHidden ? <p className="review-hidden muted">The comment was hidden by Munshi. The rating still counts.</p> : null}
          {r.photos.length ? (
            <div className="review-photos">
              {r.photos.map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <a key={src} href={src} target="_blank" rel="noopener noreferrer"><img src={src} alt="Buyer's photo" width={88} height={88} loading="lazy" /></a>
              ))}
            </div>
          ) : null}
          {r.reply ? (
            <div className="review-reply">
              <strong>Store&rsquo;s reply</strong>
              <p>{r.reply.body}</p>
            </div>
          ) : null}
          {r.notes.map((n) => (
            <div key={n.createdAt + n.body} className="review-note">
              <strong>Note from Munshi</strong>
              <p>{n.body}</p>
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}
