import FaqForm from "../../../components/seller/FaqForm";
import { dashboardPage, type DashboardHome, type Faq } from "../../../../lib/seller/api";
import { errorText } from "../../../../lib/accounts/text";
import { DASHBOARD_TEXT as T } from "../../../../lib/seller/text";

export default async function FaqPage() {
  const [{ data, error }, home] = await Promise.all([dashboardPage<{ faq: Faq }>("seller/faq/get"), dashboardPage<DashboardHome>("seller/me")]);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const suspended = home.data?.seller.status === "suspended";
  return (
    <>
      <h1>{T.faq.title}</h1>
      <p className="muted">{T.faq.intro}</p>
      {suspended ? <p className="form-error">{T.suspended}</p> : null}
      <FaqForm faq={data.faq} readOnly={suspended} />
    </>
  );
}
