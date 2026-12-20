import Link from "next/link";
import { PRIVATE_PAGE } from "../../lib/accounts/flow";
import { errorText } from "../../lib/accounts/text";
import { buyerPage, type OrderSummary } from "../../lib/orders/api";
import { ORDER_TEXT as T, formatDate, rupees, statusLabel } from "../../lib/orders/text";

export const metadata = { title: T.orders.title, ...PRIVATE_PAGE };
export const dynamic = "force-dynamic";

// The signed-in buyer's own orders.
export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ placed?: string }> }) {
  const { placed } = await searchParams;
  const { data, error } = await buyerPage<{ orders: OrderSummary[] }>("buyer/orders/list", { page: 1 }, "/orders");
  const placedNumbers = (placed || "").split(",").filter((n) => /^MM-\d{2}-\d{5,}$/.test(n)).join(", ");
  return (
    <section className="container section orders-page">
      <h1>{T.orders.title}</h1>
      {placedNumbers ? <p className="notice" role="status">{T.orders.placed(placedNumbers)}</p> : null}
      {!data ? <p className="form-error">{errorText(error)}</p> : data.orders.length === 0 ? (
        <p className="muted">{T.orders.none}</p>
      ) : (
        <ul className="order-list">
          {data.orders.map((order) => (
            <li key={order.id}>
              <div>
                <Link href={`/orders/${order.id}`}><strong>{order.order_number}</strong></Link>
                <span className={`order-status status-${order.status}`}>{statusLabel(order.status)}</span>
                {order.received_at ? <Link className="text-link" href={`/orders/${order.id}/review`}>Rate</Link> : null}
                <p className="muted">
                  {order.store_name ? `${order.store_name} · ` : ""}
                  {(order.order_items || []).map((i) => `${i.product_name} × ${i.quantity}`).join(", ")}
                </p>
                <p className="muted">{formatDate(order.placed_at || order.created_at)}</p>
              </div>
              <strong>{rupees(order.total)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
