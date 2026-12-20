import Link from "next/link";
import { notFound } from "next/navigation";
import { PRIVATE_PAGE } from "../../../lib/accounts/flow";
import { errorText } from "../../../lib/accounts/text";
import { buyerPage, type InquiryThread } from "../../../lib/inquiries/api";
import { INQUIRY_TEXT, STATUS_LABELS } from "../../../lib/inquiries/text";
import QuestionThread from "../../components/QuestionThread";
import QuestionReply from "../../components/QuestionReply";

const T = INQUIRY_TEXT.thread;
export const metadata = { title: INQUIRY_TEXT.list.title, ...PRIVATE_PAGE };
export const dynamic = "force-dynamic";

export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data, error } = await buyerPage<InquiryThread>("buyer/inquiries/get", { inquiry_id: id }, `/questions/${id}`);
  if (error === "not_found") notFound();
  if (!data) return <section className="container section"><p className="form-error">{errorText(error)}</p></section>;
  const { inquiry, messages } = data;
  return (
    <section className="container section orders-page">
      <p><Link href="/questions">← {T.back}</Link></p>
      <h1>{inquiry.product_name || inquiry.inquiry_code}</h1>
      <p>
        <span className={`order-status status-${inquiry.status}`}>{STATUS_LABELS[inquiry.status] || inquiry.status}</span>
        {" "}· {inquiry.inquiry_code}{inquiry.store_name ? ` · ${inquiry.store_name}` : ""}
        {inquiry.product_id ? <> · <Link href={`/products/${inquiry.product_id}`}>{T.product}</Link></> : null}
      </p>
      <QuestionThread messages={messages} viewer="buyer" />
      {inquiry.status === "closed" ? <p className="muted">{T.closed}</p> : <QuestionReply inquiryId={inquiry.id} role="buyer" />}
    </section>
  );
}
