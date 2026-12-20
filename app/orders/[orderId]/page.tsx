import Link from "next/link";
import { notFound } from "next/navigation";
import CancelOrderButton from "../../components/CancelOrderButton";
import DirectPaymentNotice from "../../components/DirectPaymentNotice";
import { ProtectedShield } from "../../components/ProtectedBadge";
import Returns from "../../components/orders/Returns";
import { getReturnPolicy } from "../../../lib/catalog";
import { PAYOUT_STATUS, PROTECTION_PANEL, nowMs, returnWindowOpen } from "../../../lib/protected";
import ProofUpload from "../../components/ProofUpload";
import OrderDisputes, { ReceivedButton } from "../../components/orders/OrderDisputes";
import { PRIVATE_PAGE } from "../../../lib/accounts/flow";
import { errorText } from "../../../lib/accounts/text";
import { buyerPage, type OrderDetail } from "../../../lib/orders/api";
import { ORDER_TEXT as T, PAYMENT_LABELS, PAYMENT_STATUS, SAFETY_LINE, formatDate, receiptLabel, rupees, statusLabel, trackingText } from "../../../lib/orders/text";

export const metadata = { title: T.orders.title, ...PRIVATE_PAGE };
export const dynamic = "force-dynamic";

/** A buyer may dispute once the order is shipped or delivered, or within 7 days of receiving it. */
function buyerMayDispute(order: { status: string; received_at?: string | null }): boolean {
  if (order.status === "shipped") return true;
  if (order.status !== "delivered") return false;
  return !order.received_at || Date.parse(order.received_at) > Date.now() - 7 * 86_400_000;
}

export default async function OrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const { data, error } = await buyerPage<OrderDetail>("buyer/orders/get", { order_id: orderId }, `/orders/${orderId}`);
  if (error === "not_found") notFound();
  if (!data) return <section className="container section"><p className="form-error">{errorText(error)}</p></section>;
  const { order, items, events, delivery, payment, proofs = [], disputes = [] } = data;
  const tracking = trackingText(order);
  const receipt = receiptLabel(order, "buyer");
  const deliveryDisputeOpen = disputes.some((d) => d.kind === "delivery" && d.status === "open");
  const transfer = order.payment_method === "manual_transfer";
  // A Munshi Protected order.
  const isProtected = order.protection === "protected";
  const policy = isProtected && order.seller_id ? await getReturnPolicy(order.seller_id) : null;
  const windowOpen = returnWindowOpen(order, nowMs());
  return (
    <section className="container section order-page">
      <p><Link href="/orders">← {T.orders.back}</Link></p>
      <h1>{T.orders.orderNumber} {order.order_number}</h1>
      <p><span className={`order-status status-${order.status}`}>{statusLabel(order.status)}</span>{order.store_name ? ` · ${T.orders.from} ${order.store_name}` : ""}</p>
      {order.cancel_reason && order.status === "cancelled" ? <p className="muted">{order.cancel_reason}</p> : null}
      {tracking ? <p className="tracking-line"><strong>Delivery:</strong> {tracking}</p> : null}
      {receipt ? <p className="muted">{receipt}</p> : null}
      {["confirmed", "shipped", "delivered"].includes(order.status) && !order.received_at && !deliveryDisputeOpen ? <ReceivedButton orderId={order.id} /> : null}
      {order.received_at && !deliveryDisputeOpen ? <p><Link className="btn btn-primary btn-sm" href={`/orders/${order.id}/review`}>Rate your order</Link></p> : null}
      <OrderDisputes role="buyer" orderId={order.id} disputes={disputes} canRaise={buyerMayDispute(order)} />

      <section className="dashboard-card">
        <ul className="checkout-items">
          {items.map((item, i) => (
            <li key={`${item.product_id}-${i}`}>
              <span>{item.product_id ? <Link href={`/products/${item.product_id}`}>{item.product_name}</Link> : item.product_name} × {item.quantity}</span>
              <strong>{rupees(item.line_total)}</strong>
            </li>
          ))}
        </ul>
        <p className="checkout-total"><span>{T.checkout.subtotal}</span><strong>{rupees(order.subtotal)}</strong></p>
        {order.delivery_fee != null ? <p className="checkout-total"><span>{T.checkout.delivery}</span><strong>{rupees(order.delivery_fee)}</strong></p> : null}
        <p className="checkout-total"><span>Total</span><strong>{rupees(order.total)}</strong></p>
        <p className="muted">{T.orders.payment}: {transfer ? (payment ? PAYMENT_LABELS[payment.kind] : PAYMENT_LABELS.manual_transfer) : T.checkout.cod} · {PAYMENT_STATUS[order.payment_status] || order.payment_status}</p>
        {/* Every order not paid through Munshi Protected. */}
        {isProtected ? null : <DirectPaymentNotice />}
      </section>

      {isProtected && order.status !== "cancelled" || isProtected && order.payout_status !== "n/a" ? (
        <section className="dashboard-card protection-panel">
          <p className="protection-title"><ProtectedShield /> <strong>Munshi Protected</strong> · {PAYOUT_STATUS[order.payout_status || ""] || order.payout_status}</p>
          {order.payout_status === "awaiting_payment" && order.payment_status === "proof_submitted" ? <p><strong>Payment under review.</strong> Munshi checks it and tells the store to send your order.</p> : null}
          {order.held_amount != null && ["held", "partially_refunded"].includes(order.payout_status || "") ? (
            <p>Munshi holds {rupees(order.held_amount)}{order.release_at ? ` until ${formatDate(order.release_at)} (3 days after delivery)` : " until 3 days after delivery"}.</p>
          ) : null}
          {Number(order.refunded_amount || 0) > 0 ? <p>Refunded to you through Munshi: {rupees(order.refunded_amount)}.</p> : null}
          <p className="muted">{PROTECTION_PANEL}</p>
        </section>
      ) : null}
      {isProtected ? (
        <Returns role="buyer" orderId={order.id} returns={data.returns || []} windowOpen={windowOpen} closesAt={order.release_at || null}
          changeOfMind={policy?.change_of_mind_returns === true} />
      ) : null}

      {transfer && order.status !== "cancelled" ? (
        <section className="dashboard-card payment-box">
          <h2>{isProtected ? "Pay Munshi" : T.orders.payTitle}</h2>
          {payment ? (
            <>
              <p>{T.orders.payTo(rupees(order.total))}</p>
              <dl className="account-details">
                <div><dt>{PAYMENT_LABELS[payment.kind]}</dt><dd>{payment.bank_name || ""}</dd></div>
                <div><dt>{T.orders.accountTitle}</dt><dd>{payment.account_title}</dd></div>
                <div><dt>{T.orders.accountNumber}</dt><dd><strong>{payment.account_number}</strong></dd></div>
                {payment.instructions ? <div><dt>{T.orders.note}</dt><dd>{payment.instructions}</dd></div> : null}
              </dl>
              {["unpaid", "proof_submitted"].includes(order.payment_status) ? (
                <>
                  <ProofUpload orderId={order.id} />
                  <p className="muted">{T.orders.whatsappProof}</p>
                </>
              ) : null}
            </>
          ) : <p className="muted">{T.orders.payAfterConfirm}</p>}
          {proofs.length ? (
            <>
              <h3>{T.orders.proofs}</h3>
              <ul className="proof-list">
                {proofs.map((p) => (
                  <li key={p.id}>
                    {p.url ? (
                      <a href={p.url} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt="Payment proof" loading="lazy" width={96} height={96} />
                      </a>
                    ) : null}
                    <span>{T.orders.proofStatus(p.status)} · {formatDate(p.created_at)}{p.reason ? ` · ${p.reason}` : ""}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="safety-line">{SAFETY_LINE}</p>
        </section>
      ) : null}

      {delivery ? (
        <section className="dashboard-card">
          <h2>{T.orders.deliverTo}</h2>
          <p>{delivery.recipient_name} · {delivery.phone}</p>
          <p>{[delivery.address_line, delivery.area, delivery.city].filter(Boolean).join(", ")}</p>
          {delivery.notes ? <p className="muted">{delivery.notes}</p> : null}
        </section>
      ) : null}

      <section className="dashboard-card">
        <h2>{T.orders.timeline}</h2>
        <ol className="order-timeline">
          {events.map((event, i) => (
            <li key={i}>
              <strong>{statusLabel(event.to_status)}</strong> · {formatDate(event.created_at)}
              {event.to_status === "cancelled" ? ` · ${T.orders.actor(event.actor)}` : ""}
            </li>
          ))}
        </ol>
      </section>

      {order.status === "placed" ? (
        <>
          <p className="muted">{T.orders.cancelNote}</p>
          <CancelOrderButton orderId={order.id} />
        </>
      ) : null}
    </section>
  );
}
