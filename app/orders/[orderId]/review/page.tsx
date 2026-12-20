import Link from "next/link";
import { notFound } from "next/navigation";
import { PRIVATE_PAGE } from "../../../../lib/accounts/flow";
import { errorText } from "../../../../lib/accounts/text";
import { buyerPage } from "../../../../lib/orders/api";
import OrderReviewForms, { type OrderReview } from "../../../components/reviews/OrderReviewForms";

export const metadata = { title: "Rate your order", ...PRIVATE_PAGE };
export const dynamic = "force-dynamic";

// "Rate your order": the buyer's own delivered order only; the catalogue service and
// the database check that again on every save.
export default async function ReviewOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const { data, error } = await buyerPage<OrderReview>("buyer/reviews/order", { order_id: orderId }, `/orders/${orderId}/review`);
  if (error === "not_found") notFound();
  if (!data) return <section className="container section"><p className="form-error">{errorText(error)}</p></section>;
  return (
    <section className="container section order-page review-page">
      <p><Link href={`/orders/${data.order.id}`}>← Order {data.order.order_number}</Link></p>
      <h1>Rate your order</h1>
      <OrderReviewForms data={data} />
    </section>
  );
}
