import Link from "next/link";
import { adminPage } from "../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";
import { REASON_LABELS } from "../../components/reviews/FlagForm";

type Row = {
  id: string; target_type: string; raised_by: string; reason: string; status: string; decision: string | null;
  created_at: string; decided_at: string | null; store_name: string | null; order_number: string | null; rating: number | null; comment: string | null;
};
const TARGETS: Record<string, string> = { seller_review: "Store review", product_review: "Product review", reply: "Store's reply" };

// Review disputes: stores report reviews, buyers report replies. Oldest open first.
export default async function AdminReviews({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = (await searchParams).status === "resolved" ? "resolved" : "open";
  const { data, error } = await adminPage<{ disputes: Row[] }>("reviews/disputes", { status });
  return (
    <>
      <h1>{T.nav.reviews}</h1>
      <p className="muted">A reported review or reply stays visible until you decide. Both sides get a website notice and one WhatsApp message.</p>
      <p><Link href="/admin/reviews/all">All reviews (moderate photos and comments) →</Link></p>
      <nav className="tabs" aria-label="Status">
        {["open", "resolved"].map((s) => <Link key={s} href={`/admin/reviews?status=${s}`} aria-current={status === s ? "page" : undefined}>{s}</Link>)}
      </nav>
      {!data ? <p className="form-error">{errorText(error)}</p> : !data.disputes.length ? <p className="muted">{T.none}</p> : (
        <table className="admin-table">
          <thead><tr><th>Reported</th><th>What</th><th>By</th><th>Reason</th><th>Store · order</th><th>Review</th><th>{status === "open" ? "" : "Decision"}</th></tr></thead>
          <tbody>
            {data.disputes.map((d) => (
              <tr key={d.id}>
                <td>{formatDate(d.created_at)}</td>
                <td>{TARGETS[d.target_type] || d.target_type}</td>
                <td>{d.raised_by === "seller" ? "Store" : "Buyer"}</td>
                <td>{REASON_LABELS[d.reason] || d.reason}</td>
                <td>{d.store_name || "—"}{d.order_number ? ` · ${d.order_number}` : ""}</td>
                <td>{d.rating ? `${"★".repeat(d.rating)} ` : ""}{d.comment ? `“${d.comment.slice(0, 80)}${d.comment.length > 80 ? "…" : ""}”` : ""}</td>
                <td>{status === "open" ? <Link className="btn btn-primary btn-sm" href={`/admin/reviews/${d.id}`}>Open</Link> : <Link href={`/admin/reviews/${d.id}`}>{d.decision}</Link>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
