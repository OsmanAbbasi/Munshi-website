"use client";
// The store's payment methods. Account details are shown only to the buyer of an
// order that uses the method, after the store confirms it; never on public pages. Never PINs or passwords.
import { useActionState, useState } from "react";
import { deletePaymentMethod, savePaymentMethod, type FormState } from "../../seller/dashboard/actions";
import { errorText } from "../../../lib/accounts/text";
import type { PaymentMethod } from "../../../lib/orders/api";
import { PAYMENT_LABELS, SAFETY_LINE } from "../../../lib/orders/text";

function MethodForm({ method, readOnly }: { method?: PaymentMethod; readOnly: boolean }) {
  const [state, act, working] = useActionState<FormState, FormData>(savePaymentMethod, {});
  const [kind, setKind] = useState(method?.kind || "bank_transfer");
  return (
    <form action={act} className="form-grid payment-method-form">
      {method ? <input type="hidden" name="id" value={method.id} /> : null}
      <label>
        Method
        <select className="input" name="kind" value={kind} onChange={(e) => setKind(e.target.value)} disabled={Boolean(method) || readOnly}>
          {["bank_transfer", "jazzcash", "easypaisa"].map((k) => <option key={k} value={k}>{PAYMENT_LABELS[k]}</option>)}
        </select>
        {method ? <input type="hidden" name="kind" value={kind} /> : null}
      </label>
      <label>Account title<input className="input" name="account_title" defaultValue={method?.account_title || ""} maxLength={80} required disabled={readOnly} /></label>
      <label>
        {kind === "bank_transfer" ? "Account number or IBAN" : `${PAYMENT_LABELS[kind]} mobile number`}
        <input className="input" name="account_number" defaultValue={method?.account_number_or_iban || ""} maxLength={40} required disabled={readOnly} />
      </label>
      {kind === "bank_transfer" ? <label>Bank<input className="input" name="bank_name" defaultValue={method?.bank_name || ""} maxLength={80} required disabled={readOnly} /></label> : null}
      <label>Note for buyers (optional)<input className="input" name="instructions" defaultValue={method?.instructions || ""} maxLength={300} placeholder="For example: write the order number in the transfer note" disabled={readOnly} /></label>
      {method ? (
        <label className="checkbox"><select className="input" name="enabled" defaultValue={method.enabled ? "on" : "off"} disabled={readOnly}><option value="on">Offered to buyers</option><option value="off">Switched off</option></select></label>
      ) : null}
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      {state.saved ? <p className="muted" role="status">Saved.</p> : null}
      {readOnly ? null : <button className="btn btn-primary btn-sm" disabled={working}>{method ? "Save" : "Add method"}</button>}
    </form>
  );
}

function CodToggle({ enabled, readOnly }: { enabled: boolean; readOnly: boolean }) {
  const [state, act, working] = useActionState<FormState, FormData>(savePaymentMethod, {});
  return (
    <form action={act} className="order-action">
      <input type="hidden" name="kind" value="cod" />
      {enabled ? null : <input type="hidden" name="enabled" value="on" />}
      <span><strong>Cash on delivery</strong> · {enabled ? "Offered to buyers" : "Switched off"}</span>
      {readOnly ? null : <button className="btn btn-outline btn-sm" disabled={working}>{enabled ? "Switch off" : "Switch on"}</button>}
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </form>
  );
}

function DeleteMethod({ id }: { id: string }) {
  const [state, act, working] = useActionState<FormState, FormData>(() => deletePaymentMethod(id), {});
  return (
    <form action={act} onSubmit={(e) => { if (!window.confirm("Remove this payment method? Orders already placed keep their details.")) e.preventDefault(); }}>
      <button className="btn btn-ghost btn-sm danger" disabled={working}>Remove</button>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
    </form>
  );
}

export default function PaymentMethods({ methods, codEnabled, readOnly }: { methods: PaymentMethod[]; codEnabled: boolean; readOnly: boolean }) {
  return (
    <>
      <section className="dashboard-card"><CodToggle enabled={codEnabled} readOnly={readOnly} /></section>
      {methods.map((m) => (
        <section className="dashboard-card" key={m.id}>
          <h2>{PAYMENT_LABELS[m.kind]}{m.bank_name ? ` (${m.bank_name})` : ""}</h2>
          <MethodForm method={m} readOnly={readOnly} />
          {readOnly ? null : <DeleteMethod id={m.id} />}
        </section>
      ))}
      {readOnly ? null : (
        <section className="dashboard-card">
          <h2>Add a transfer method</h2>
          <MethodForm readOnly={false} />
        </section>
      )}
      <p className="muted">{SAFETY_LINE}</p>
    </>
  );
}
