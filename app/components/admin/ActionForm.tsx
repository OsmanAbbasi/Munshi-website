"use client";
// One admin form: a bound Server Action, its fields, and the result.
import { useActionState } from "react";
import type { AdminState } from "../../admin/actions";
import { errorText } from "../../../lib/accounts/text";
import { ADMIN_TEXT } from "../../../lib/admin/text";

type Props = {
  action: (prev: AdminState, form: FormData) => Promise<AdminState>;
  submit: string;
  danger?: boolean;
  confirm?: string;
  className?: string;
  children?: React.ReactNode;
};

export default function ActionForm({ action, submit, danger, confirm, className, children }: Props) {
  const [state, run, pending] = useActionState<AdminState, FormData>(action, {});
  return (
    <form
      action={run}
      className={`admin-form ${className || ""}`}
      onSubmit={(event) => { if (confirm && !window.confirm(confirm)) event.preventDefault(); }}
    >
      {children}
      <button className={`btn btn-sm ${danger ? "btn-ghost danger" : "btn-primary"}`} disabled={pending}>{submit}</button>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      {state.saved ? <p className="muted" role="status">{state.message || ADMIN_TEXT.saved}</p> : null}
    </form>
  );
}
