import Link from "next/link";
import { notFound } from "next/navigation";
import OrderActions from "../../../../components/seller/OrderActions";
import PaymentActions from "../../../../components/seller/PaymentActions";
import OrderDisputes from "../../../../components/orders/OrderDisputes";
import Returns from "../../../../components/orders/Returns";
import { ProtectedShield } from "../../../../components/ProtectedBadge";
import { PAYOUT_STATUS } from "../../../../../lib/protected";
import { errorText } from "../../../../../lib/accounts/text";
import { dashboardPage, type DashboardHome } from "../../../../../lib/seller/api";
import type { OrderDetail } from "../../../../../lib/orders/api";
import { ORDER_TEXT, PAYMENT_LABELS, PAYMENT_STATUS, STORE_STATUS_LABELS, formatDate, receiptLabel, rupees, statusLabel, trackingText } from "../../../../../lib/orders/text";

const T = ORDER_TEXT.store;

export default async function DashboardOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const [{ data, error }, home] = await Promise.all([
    dashboardPage<OrderDetail>("seller/orders/get", { order_id: orderId }),
    dashboardPage<DashboardHome>("seller/me"),
  ]);
  if (error === "not_found") notFound();
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const { order, items, events, delivery, payment, proofs = [], disputes = [] } = data;
  const tracking = trackingText(order);
  const receipt = receiptLabel(order, "seller");
  const T2 = ORDER_TEXT;
  const suspended = home.data?.seller.status === "suspended";
  // On a Munshi Protected order Munshi checks the payment; the store ships only after that.
  const isProtected = order.protection === "protected";
  const held = ["held", "ready", "partially_refunded"].includes(order.payout_status || "");
  return (
    <>
      <p><Link href="/seller/dashboard/orders">← {T.title}</Link></p>
      <h1>{ORDER_TEXT.orders.orderNumber} {order.order_number}</h1>
      <p><span className={`order-status status-${order.status}`}>{STORE_STATUS_LABELS[order.status] || order.status}</span> · {formatDate(order.placed_at || order.created_at)}</p>
      {order.cancel_reason && order.status === "cancelled" ? <p className="muted">{order.cancel_reason}</p> : null}
      {isProtected ? (
        <section className="dashboard-card protection-panel">
          <p className="protection-title"><ProtectedShield /> <strong>Munshi Protected order</strong> · {PAYOUT_STATUS[order.payout_status || ""] || order.payout_status}</p>
          {order.payout_status === "awaiting_payment" && ["confirmed", "shipped"].includes(order.status) ? <p><strong>Don&rsquo;t send it yet.</strong> The buyer pays Munshi; Munshi tells you when the payment is in.</p> : null}
          {held && order.status === "confirmed" ? <p><strong>Munshi has the payment.</strong> Send the order now with a courier and tracking number (self delivery isn&rsquo;t allowed).</p> : null}
          {held && order.release_at ? <p className="muted">The buyer can ask for a return until {formatDate(order.release_at)}. Munshi pays you weekly after that, minus the Protected fee.</p> : null}
        </section>
      ) : null}

      <section className="dashboard-card">
        <ul className="checkout-items">
          {items.map((item, i) => (
            <li key={`${item.product_id}-${i}`}><span>{item.product_name} × {item.quantity} · {rupees(item.unit_price)}</span><strong>{rupees(item.line_total)}</strong></li>
          ))}
        </ul>
        <p className="checkout-total"><span>{ORDER_TEXT.checkout.subtotal}</span><strong>{rupees(order.subtotal)}</strong></p>
        {order.delivery_fee != null ? <p className="checkout-total"><span>{ORDER_TEXT.checkout.delivery}</span><strong>{rupees(order.delivery_fee)}</strong></p> : null}
        <p className="checkout-total"><span>Total</span><strong>{rupees(order.total)}</strong></p>
        <p className="muted">{ORDER_TEXT.orders.payment}: {order.payment_method === "manual_transfer" ? (payment ? `${PAYMENT_LABELS[payment.kind]}${payment.bank_name ? ` (${payment.bank_name})` : ""}` : PAYMENT_LABELS.manual_transfer) : ORDER_TEXT.checkout.cod} · {PAYMENT_STATUS[order.payment_status] || order.payment_status}</p>
        {order.fee_status ? <p className="muted">{T.feeLine(rupees(order.fee_amount), ORDER_TEXT.fees.feeStatus(order.fee_status))}</p> : null}
      </section>

      <section className="dashboard-card">
        <h2>{T.buyer}</h2>
        {delivery ? (
          <>
            <p>{delivery.recipient_name} · {delivery.phone}</p>
            <p>{[delivery.address_line, delivery.area, delivery.city].filter(Boolean).join(", ")}</p>
            {delivery.notes ? <p className="muted">{delivery.notes}</p> : null}
          </>
        ) : (
          <>
            <p>{T.city}: {order.delivery_city || "—"}</p>
            {order.status === "placed" ? <p className="muted">{T.contactHidden}</p> : null}
          </>
        )}
      </section>

      {!isProtected && order.payment_method === "manual_transfer" && ["confirmed", "shipped", "delivered"].includes(order.status) ? (
        <section className="dashboard-card payment-box">
          <h2>{T2.orders.payTitle}</h2>
          {proofs.length ? (
            <>
              <h3>{T2.orders.proofs}</h3>
              <ul className="proof-list">
                {proofs.map((p) => (
                  <li key={p.id}>
                    {p.url ? (
                      <a href={p.url} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt="Payment proof" loading="lazy" width={96} height={96} />
                      </a>
                    ) : null}
                    <span>{T2.orders.proofStatus(p.status)} · {formatDate(p.created_at)}{p.reason ? ` · ${p.reason}` : ""}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {suspended ? null : <PaymentActions orderId={order.id} paymentStatus={order.payment_status} />}
          {order.payment_status !== "paid" ? <p className="muted">{T.paymentHint(order.order_number)}</p> : null}
        </section>
      ) : null}
      {tracking ? <p className="tracking-line"><strong>Delivery:</strong> {tracking}</p> : null}
      {receipt ? <p className="muted">{receipt}</p> : null}
      {suspended ? null : <OrderActions orderId={order.id} status={order.status} hasTracking={Boolean(order.delivery_method)} protectedOrder={isProtected} paymentHeld={held} />}
      {isProtected ? <Returns role="seller" orderId={order.id} returns={data.returns || []} windowOpen={false} closesAt={null} changeOfMind={false} /> : null}
      <OrderDisputes role="seller" orderId={order.id} disputes={disputes}
        canRaise={!suspended && !isProtected && order.payment_method === "manual_transfer" && ["confirmed", "shipped", "delivered"].includes(order.status)} />
      {order.status !== "delivered" && order.status !== "cancelled" ? <p className="muted">{T.whatsappHint(order.order_number)}</p> : null}

      <section className="dashboard-card">
        <h2>{ORDER_TEXT.orders.timeline}</h2>
        <ol className="order-timeline">
          {events.map((event, i) => (
            <li key={i}><strong>{statusLabel(event.to_status)}</strong> · {formatDate(event.created_at)} · {T.actor(event.actor)}{event.note ? ` · ${event.note}` : ""}</li>
          ))}
        </ol>
      </section>
    </>
  );
}
