"use client";
// Permanent deletion of an unpublished product.
import { useActionState } from "react";
import { deleteProduct, type FormState } from "../../seller/dashboard/actions";
import { errorText } from "../../../lib/accounts/text";
import { DASHBOARD_TEXT as T } from "../../../lib/seller/text";

export default function DeleteButton({ productId }: { productId: string }) {
  const [state, act, working] = useActionState<FormState, FormData>(deleteProduct.bind(null, productId), {});
  return (
    <form
      action={act}
      className="status-form"
      onSubmit={(event) => {
        if (!window.confirm(T.products.deleteConfirm)) event.preventDefault();
      }}
    >
      <button className="btn btn-ghost btn-sm danger" disabled={working}>{T.products.delete}</button>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </form>
  );
}
