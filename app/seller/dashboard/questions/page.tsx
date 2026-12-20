import Link from "next/link";
import { errorText } from "../../../../lib/accounts/text";
import { dashboardPage } from "../../../../lib/seller/api";
import type { InquiryList } from "../../../../lib/inquiries/api";
import { INQUIRY_TEXT, STORE_STATUS_LABELS } from "../../../../lib/inquiries/text";
import { formatDate } from "../../../../lib/orders/text";

const T = INQUIRY_TEXT.list;

// Questions Munshi relayed to this store. Buyers stay anonymous.
export default async function DashboardQuestionsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const open = status === "open";
  const { data, error } = await dashboardPage<InquiryList>("seller/inquiries/list", { page: 1, status: open ? "open" : null });
  return (
    <>
      <h1>{T.storeTitle}</h1>
      {data?.waiting ? <p className="notice" role="status">{T.waiting(data.waiting)}</p> : null}
      <nav className="tabs" aria-label={T.storeTitle}>
        <Link href="/seller/dashboard/questions" aria-current={!open ? "page" : undefined}>{T.all}</Link>
        <Link href="/seller/dashboard/questions?status=open" aria-current={open ? "page" : undefined}>{T.open}</Link>
      </nav>
      {!data ? <p className="form-error">{errorText(error)}</p> : data.inquiries.length === 0 ? <p className="muted">{T.storeNone}</p> : (
        <ul className="order-list">
          {data.inquiries.map((q) => (
            <li key={q.id}>
              <div>
                <Link href={`/seller/dashboard/questions/${q.id}`}><strong>{q.product_name || q.inquiry_code}</strong></Link>
                <span className={`order-status status-${q.status}`}>{STORE_STATUS_LABELS[q.status] || q.status}</span>
                <p className="muted">{q.inquiry_code} · {formatDate(q.last_activity_at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
