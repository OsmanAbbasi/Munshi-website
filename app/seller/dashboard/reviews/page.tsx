import Link from "next/link";
import { dashboardPage, type DashboardHome } from "../../../../lib/seller/api";
import { errorText } from "../../../../lib/accounts/text";
import SellerReviewItem, { type SellerReview } from "../../../components/reviews/SellerReviewItem";

export const dynamic = "force-dynamic";

type ReviewList = {
  page: number; more: boolean; store_slug: string | null; reviews: SellerReview[];
  products: { id: string; name: string }[];
  disputes: { id: string; target_type: string; reason: string; status: string; decision: string | null; admin_note: string | null; created_at: string; decided_at: string | null }[];
};
type Search = { type?: string; stars?: string; replied?: string; product?: string; page?: string };
const pick = (value: string | undefined, allowed: string[]) => (value && allowed.includes(value) ? value : "");

// The store's Reviews tab: every store and product review with filters, one public
// reply each, and "Report to Munshi". Opening the tab clears the "new reviews" badge.
export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const q = await searchParams;
  const filters = {
    type: pick(q.type, ["seller", "product"]), stars: pick(q.stars, ["1", "2", "3", "4", "5"]), replied: pick(q.replied, ["yes", "no"]),
    product: /^[0-9a-f-]{36}$/.test(q.product || "") ? q.product! : "", page: Math.max(1, Number.parseInt(q.page || "1", 10) || 1),
  };
  const [{ data, error }, me] = await Promise.all([
    dashboardPage<ReviewList>("seller/reviews/list", { type: filters.type || undefined, stars: filters.stars ? Number(filters.stars) : undefined,
      replied: filters.replied || undefined, product_id: filters.product || undefined, page: filters.page }),
    dashboardPage<DashboardHome>("seller/me"),
  ]);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const suspended = me.data?.seller.status === "suspended";
  const link = (page: number) => {
    const params = new URLSearchParams(Object.entries({ ...filters, page: String(page) }).filter(([, v]) => v && v !== "1") as [string, string][]);
    return `/seller/dashboard/reviews${params.size ? `?${params}` : ""}`;
  };
  return (
    <>
      <h1>Reviews</h1>
      <p className="muted">
        Buyers rate your store and products after delivery. Reply once to each review (you can edit it). If a review is false, abusive or about another
        order, report it: it stays visible until Munshi decides, and both sides are told the outcome.
        {data.store_slug ? <> See them on <a href={`/store/${data.store_slug}#reviews`} target="_blank" rel="noopener noreferrer">your store page ↗</a>.</> : null}
      </p>
      <form className="review-filters" method="get">
        <label>Type
          <select className="input" name="type" defaultValue={filters.type}>
            <option value="">All</option><option value="seller">Store ratings</option><option value="product">Product reviews</option>
          </select>
        </label>
        <label>Stars
          <select className="input" name="stars" defaultValue={filters.stars}>
            <option value="">Any</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
          </select>
        </label>
        <label>Reply
          <select className="input" name="replied" defaultValue={filters.replied}>
            <option value="">Any</option><option value="no">Not replied</option><option value="yes">Replied</option>
          </select>
        </label>
        {data.products.length ? (
          <label>Product
            <select className="input" name="product" defaultValue={filters.product}>
              <option value="">All products</option>
              {data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        ) : null}
        <button className="btn btn-outline btn-sm">Show</button>
      </form>
      {data.reviews.length ? (
        <ul className="review-list dashboard-reviews">
          {data.reviews.map((r) => <SellerReviewItem key={`${r.type}-${r.id}`} review={r} suspended={suspended} />)}
        </ul>
      ) : (
        <p className="muted">No reviews match. Buyers can rate your store after an order is delivered; Munshi also asks them on WhatsApp.</p>
      )}
      <nav className="pagination" aria-label="Pages">
        {filters.page > 1 ? <Link href={link(filters.page - 1)}>← Newer</Link> : null}
        {data.more ? <Link href={link(filters.page + 1)}>Older →</Link> : null}
      </nav>
    </>
  );
}
