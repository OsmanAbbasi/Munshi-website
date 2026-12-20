"use client";
// A store's order buttons. Shipping or
// delivering needs a courier and its tracking number, or "I deliver myself / my rider". The catalogue
// service and the database check the store, the order's status, stock, the reason and the tracking again.
import { useActionState, useState } from "react";
import { sellerOrderAction, type FormState } from "../../seller/dashboard/actions";
import { errorText } from "../../../lib/accounts/text";
import { COURIERS, ORDER_TEXT } from "../../../lib/orders/text";

const T = ORDER_TEXT.store;

function ActionForm({ orderId, action, children, label, className = "btn btn-primary btn-sm" }: { orderId: string; action: "confirm" | "cancel" | "ship" | "deliver"; children?: React.ReactNode; label: string; className?: string }) {
  const [state, act, working] = useActionState<FormState, FormData>(sellerOrderAction.bind(null, orderId, action), {});
  return (
    <form action={act} className="order-action">
      {children}
      <button className={className} disabled={working}>{label}</button>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      {state.saved ? <p className="muted" role="status">{T.updated}</p> : null}
    </form>
  );
}

/** Courier + tracking number, or the store's own rider. */
function DispatchFields({ name, courierOnly = false }: { name: string; courierOnly?: boolean }) {
  const [method, setMethod] = useState<"courier" | "self">("courier");
  const [courier, setCourier] = useState(COURIERS[0]);
  return (
    <fieldset className="dispatch-fields">
      <legend>How is it delivered?</legend>
      <label className="radio"><input type="radio" name="method" value="courier" checked={method === "courier"} onChange={() => setMethod("courier")} /> By courier</label>
      {courierOnly ? null : <label className="radio"><input type="radio" name="method" value="self" checked={method === "self"} onChange={() => setMethod("self")} /> I deliver myself / my rider</label>}
      {method === "courier" ? (
        <div className="dispatch-courier">
          <label>Courier
            <select className="input" name="courier_choice" value={courier} onChange={(e) => setCourier(e.target.value)}>
              {COURIERS.map((c) => <option key={c}>{c}</option>)}
              <option value="other">Other</option>
            </select>
          </label>
          {courier === "other" ? <label>Courier name<input className="input" name="courier_other" maxLength={40} required /></label> : null}
          <label>Tracking number
            <input className="input" name="tracking" required maxLength={40} pattern="[A-Za-z0-9][A-Za-z0-9 \-]{2,38}[A-Za-z0-9]" aria-describedby={`${name}-help`} />
          </label>
          <p className="muted" id={`${name}-help`}>The buyer sees the courier and tracking number.</p>
        </div>
      ) : null}
    </fieldset>
  );
}

export default function OrderActions({ orderId, status, hasTracking = false, protectedOrder = false, paymentHeld = false }: {
  orderId: string; status: string; hasTracking?: boolean; protectedOrder?: boolean; paymentHeld?: boolean;
}) {
  // A Protected order ships only after Munshi has the payment, by courier with tracking; once
  // Munshi holds the money only Munshi can cancel it.
  const canSend = !protectedOrder || paymentHeld;
  return (
    <div className="order-actions">
      {status === "placed" ? (
        <ActionForm orderId={orderId} action="confirm" label={T.confirm}>
          <label>{T.deliveryFee}<input className="input" name="delivery_fee" type="number" min={0} max={100000} step={1} inputMode="numeric" /></label>
        </ActionForm>
      ) : null}
      {status === "confirmed" && canSend ? (
        <ActionForm orderId={orderId} action="ship" label={T.ship}>
          <DispatchFields name={`ship-${orderId}`} courierOnly={protectedOrder} />
        </ActionForm>
      ) : null}
      {status === "shipped" && hasTracking && canSend ? <ActionForm orderId={orderId} action="deliver" label={T.deliver} className="btn btn-outline btn-sm" /> : null}
      {canSend && (status === "confirmed" || status === "shipped" && !hasTracking) ? (
        <details className="deliver-direct">
          <summary>{T.deliver} (without shipping first)</summary>
          <ActionForm orderId={orderId} action="deliver" label={T.deliver} className="btn btn-outline btn-sm">
            <DispatchFields name={`deliver-${orderId}`} courierOnly={protectedOrder} />
          </ActionForm>
        </details>
      ) : null}
      {status === "placed" || status === "confirmed" && !(protectedOrder && paymentHeld) ? (
        <ActionForm orderId={orderId} action="cancel" label={T.cancel} className="btn btn-ghost btn-sm danger">
          <label>{T.cancelReason}<input className="input" name="reason" maxLength={300} required /></label>
        </ActionForm>
      ) : null}
    </div>
  );
}
