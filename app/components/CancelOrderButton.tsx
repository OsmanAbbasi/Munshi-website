"use client";
import { useActionState } from "react";
import { cancelOrder, type CancelState } from "../orders/actions";
import { errorText } from "../../lib/accounts/text";
import { ORDER_TEXT as T } from "../../lib/orders/text";

export default function CancelOrderButton({ orderId }: { orderId: string }) {
  const [state, act, working] = useActionState<CancelState, FormData>(() => cancelOrder(orderId), {});
  return (
    <form
      action={act}
      onSubmit={(event) => {
        if (!window.confirm(T.orders.cancelConfirm)) event.preventDefault();
      }}
    >
      <button className="btn btn-outline btn-sm danger" disabled={working}>{T.orders.cancel}</button>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      {state.done ? <p className="muted" role="status">{T.orders.cancelled}</p> : null}
    </form>
  );
}
