"use client";
import { useActionState } from "react";
import { setProductStatus, type FormState } from "../../seller/dashboard/actions";
import { errorText } from "../../../lib/accounts/text";
import { DASHBOARD_TEXT as T } from "../../../lib/seller/text";

export default function StatusButton({ productId, status, label }: { productId: string; status: string; label?: string }) {
  const next = status === "active" ? "inactive" : "active";
  const [state, act, working] = useActionState<FormState, FormData>(setProductStatus.bind(null, productId, next), {});
  return (
    <form action={act} className="status-form">
      <button className={next === "inactive" ? "btn btn-outline btn-sm" : "btn btn-primary btn-sm"} disabled={working}>
        {label || (next === "inactive" ? T.products.unpublish : T.products.republish)}
      </button>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      {state.saved ? <p className="muted" role="status">{T.products.statusChanged}</p> : null}
    </form>
  );
}
