import Link from "next/link";
import { notFound } from "next/navigation";
import { errorText } from "../../../../../lib/accounts/text";
import { dashboardPage, type DashboardHome } from "../../../../../lib/seller/api";
import type { InquiryThread } from "../../../../../lib/inquiries/api";
import { INQUIRY_TEXT, STORE_STATUS_LABELS } from "../../../../../lib/inquiries/text";
import QuestionThread from "../../../../components/QuestionThread";
import QuestionReply from "../../../../components/QuestionReply";

const T = INQUIRY_TEXT.thread;

export default async function DashboardQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ data, error }, home] = await Promise.all([
    dashboardPage<InquiryThread>("seller/inquiries/get", { inquiry_id: id }),
    dashboardPage<DashboardHome>("seller/me"),
  ]);
  if (error === "not_found") notFound();
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const { inquiry, messages } = data;
  const suspended = home.data?.seller.status === "suspended";
  return (
    <>
      <p><Link href="/seller/dashboard/questions">← {T.storeBack}</Link></p>
      <h1>{inquiry.product_name || inquiry.inquiry_code}</h1>
      <p><span className={`order-status status-${inquiry.status}`}>{STORE_STATUS_LABELS[inquiry.status] || inquiry.status}</span> · {inquiry.inquiry_code}</p>
      <QuestionThread messages={messages} viewer="seller" />
      {inquiry.status === "closed" ? <p className="muted">{T.closed}</p> : suspended ? null : (
        <>
          <QuestionReply inquiryId={inquiry.id} role="seller" />
          <p className="muted">{T.whatsappHint(inquiry.inquiry_code)}</p>
        </>
      )}
    </>
  );
}
