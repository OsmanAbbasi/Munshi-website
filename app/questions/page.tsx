import Link from "next/link";
import { PRIVATE_PAGE } from "../../lib/accounts/flow";
import { errorText } from "../../lib/accounts/text";
import { buyerPage, type InquiryList } from "../../lib/inquiries/api";
import { INQUIRY_TEXT, STATUS_LABELS } from "../../lib/inquiries/text";
import { formatDate } from "../../lib/orders/text";

const T = INQUIRY_TEXT.list;
export const metadata = { title: T.title, ...PRIVATE_PAGE };
export const dynamic = "force-dynamic";

// The signed-in buyer's own questions.
export default async function QuestionsPage() {
  const { data, error } = await buyerPage<InquiryList>("buyer/inquiries/list", { page: 1 }, "/questions");
  return (
    <section className="container section orders-page">
      <h1>{T.title}</h1>
      {!data ? <p className="form-error">{errorText(error)}</p> : data.inquiries.length === 0 ? <p className="muted">{T.none}</p> : (
        <ul className="order-list">
          {data.inquiries.map((q) => (
            <li key={q.id}>
              <div>
                <Link href={`/questions/${q.id}`}><strong>{q.product_name || q.inquiry_code}</strong></Link>
                <span className={`order-status status-${q.status}`}>{STATUS_LABELS[q.status] || q.status}</span>
                <p className="muted">{q.inquiry_code}{q.store_name ? ` · ${q.store_name}` : ""} · {formatDate(q.last_activity_at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
