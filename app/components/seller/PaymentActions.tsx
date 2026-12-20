"use client";
// The store marks a transfer order paid, or asks for new proof with a reason.
import { useActionState } from "react";
import { sellerPaymentAction, type FormState } from "../../seller/dashboard/actions";
import { errorText } from "../../../lib/accounts/text";
import { ORDER_TEXT } from "../../../lib/orders/text";

const T = ORDER_TEXT.store;

export default function PaymentActions({ orderId, paymentStatus }: { orderId: string; paymentStatus: string }) {
  const [paid, markPaid, paying] = useActionState<FormState, FormData>(sellerPaymentAction.bind(null, orderId, "mark_paid"), {});
  const [again, askAgain, asking] = useActionState<FormState, FormData>(sellerPaymentAction.bind(null, orderId, "request_new_proof"), {});
  if (paymentStatus === "paid") return null;
  return (
    <div className="order-actions">
      <form action={markPaid} className="order-action">
        <button className="btn btn-primary btn-sm" disabled={paying}>{T.markPaid}</button>
        {paid.error ? <p className="form-error" role="alert">{errorText(paid.error)}</p> : null}
      </form>
      {paymentStatus === "proof_submitted" ? (
        <form action={askAgain} className="order-action">
          <label>{T.notPaidReason}<input className="input" name="reason" maxLength={300} required /></label>
          <button className="btn btn-ghost btn-sm danger" disabled={asking}>{T.notPaid}</button>
          {again.error ? <p className="form-error" role="alert">{errorText(again.error)}</p> : null}
        </form>
      ) : null}
    </div>
  );
}
