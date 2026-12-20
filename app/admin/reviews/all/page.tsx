import Link from "next/link";
import { adminPage } from "../../../../lib/admin/api";
import { errorText } from "../../../../lib/accounts/text";
import { formatDate } from "../../../../lib/orders/text";
import ActionForm from "../../../components/admin/ActionForm";
import { moderateReview } from "../../actions";

type Review = {
  id: string; rating: number; delivery_rating?: number | null; comment: string | null; status: string; source?: string; product_name?: string | null;
  photos: { path: string; url: string }[]; created_at: string; edited_at: string | null;
  seller_id: string; store_name: string | null; buyer_name: string | null; buyer_phone: string | null; order_number: string | null;
};
type Search = { type?: string; stars?: string; photos?: string; page?: string };

const Reason = () => <input className="input" name="reason" maxLength={300} required placeholder="Reason (kept in the audit log)" aria-label="Reason" />;

// All reviews: admins check reviews without waiting for a report, and remove one photo,
// hide a comment (the stars stay) or remove a review. Every action is audited and the buyer is told.
export default async function AdminAllReviews({ searchParams }: { searchParams: Promise<Search> }) {
  const q = await searchParams;
  const type = q.type === "seller" ? "seller" : "product";
  const page = Math.max(1, Number.parseInt(q.page || "1", 10) || 1);
  const { data, error } = await adminPage<{ reviews: Review[] }>("reviews/list", {
    type, stars: /^[1-5]$/.test(q.stars || "") ? Number(q.stars) : undefined, photos: q.photos === "yes" ? "yes" : undefined, page,
  });
  const link = (patch: Partial<Search>) => `/admin/reviews/all?${new URLSearchParams(Object.entries({ type, stars: q.stars, photos: q.photos, ...patch }).filter(([, v]) => v) as [string, string][])}`;
  return (
    <>
      <p><Link href="/admin/reviews">← Review disputes</Link></p>
      <h1>All reviews</h1>
      <nav className="tabs" aria-label="Type">
        <Link href={link({ type: "product", page: undefined })} aria-current={type === "product" ? "page" : undefined}>Product reviews</Link>
        <Link href={link({ type: "seller", page: undefined })} aria-current={type === "seller" ? "page" : undefined}>Store reviews</Link>
      </nav>
      <form className="review-filters" method="get">
        <input type="hidden" name="type" value={type} />
        <label>Stars
          <select className="input" name="stars" defaultValue={q.stars || ""}>
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} ★</option>)}
          </select>
        </label>
        {type === "product" ? (
          <label>Photos
            <select className="input" name="photos" defaultValue={q.photos || ""}>
              <option value="">Any</option><option value="yes">With photos</option>
            </select>
          </label>
        ) : null}
        <button className="btn btn-outline btn-sm">Show</button>
      </form>
      {!data ? <p className="form-error">{errorText(error)}</p> : !data.reviews.length ? <p className="muted">No reviews.</p> : (
        <ul className="review-list">
          {data.reviews.map((r) => (
            <li key={r.id} className="review-item">
              <div className="review-meta">
                <strong>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</strong>
                {r.delivery_rating ? <span>Delivery {r.delivery_rating}/5</span> : null}
                <span className="muted">{formatDate(r.created_at)} · {r.status}{r.source === "whatsapp" ? " · WhatsApp" : ""}</span>
              </div>
              <p className="muted">
                <Link href={`/admin/sellers/${r.seller_id}`}>{r.store_name || "Store"}</Link>{r.order_number ? ` · ${r.order_number}` : ""}
                {r.product_name ? ` · ${r.product_name}` : ""} · buyer {r.buyer_name || "—"} {r.buyer_phone || ""}
              </p>
              {r.comment ? <p className="review-comment">{r.status === "text_hidden" ? <span className="muted">(hidden) </span> : null}{r.comment}</p> : null}
              {r.photos.length ? (
                <div className="admin-review-photos">
                  {r.photos.map((p) => (
                    <div key={p.path} className="admin-review-photo">
                      <a href={p.url} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt="Review photo" width={96} height={96} />
                      </a>
                      <ActionForm action={moderateReview.bind(null, type, r.id, "remove_photo", p.path)} submit="Delete photo" danger confirm="Delete this photo for good?">
                        <Reason />
                      </ActionForm>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="admin-row">
                {r.comment && r.status === "visible" ? (
                  <ActionForm action={moderateReview.bind(null, type, r.id, "hide_comment", null)} submit="Hide comment" confirm="Hide the comment? The stars still count.">
                    <Reason />
                  </ActionForm>
                ) : null}
                <ActionForm action={moderateReview.bind(null, type, r.id, "remove_review", null)} submit="Remove review" danger confirm="Remove this review? It leaves the ratings.">
                  <Reason />
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
      )}
      <nav className="pagination" aria-label="Pages">
        {page > 1 ? <Link href={link({ page: String(page - 1) })}>← Newer</Link> : null}
        {data && data.reviews.length === 20 ? <Link href={link({ page: String(page + 1) })}>Older →</Link> : null}
      </nav>
    </>
  );
}
