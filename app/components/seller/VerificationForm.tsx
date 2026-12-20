"use client";
// The store asks Munshi for the identity check. Business details only: Munshi then calls on
// WhatsApp video to see the ID, the shop and the stock. No document is uploaded or stored.
import { useActionState } from "react";
import { requestVerification, type FormState } from "../../seller/dashboard/actions";
import { errorText } from "../../../lib/accounts/text";
import { BUSINESS_TYPES } from "../../../lib/seller/trust";

export default function VerificationForm({ readOnly }: { readOnly: boolean }) {
  const [state, act, working] = useActionState<FormState, FormData>(requestVerification, {});
  if (state.saved) {
    return <p className="notice" role="status">Thank you. Munshi will message you on WhatsApp to arrange a short video call.</p>;
  }
  return (
    <form action={act} className="account-form dashboard-form">
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      <fieldset disabled={readOnly || working}>
        <label>Business name
          <input className="input" name="business_name" required minLength={2} maxLength={120} />
        </label>
        <label>Type of business
          <select className="input" name="business_type" required defaultValue="shop">
            {Object.entries(BUSINESS_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>City
          <input className="input" name="city" required minLength={2} maxLength={80} />
        </label>
        <label>Business address (shop, market or area)
          <input className="input" name="address" required minLength={5} maxLength={300} />
        </label>
        <label>What you sell and where your stock is kept
          <textarea className="input" name="description" required minLength={10} maxLength={1000} rows={3} />
        </label>
        <label>Best time for a short video call (optional)
          <input className="input" name="call_time" maxLength={120} placeholder="For example: weekdays after 4 pm" />
        </label>
        <p className="muted">
          Don&rsquo;t upload or type your CNIC or any document. On the video call Munshi looks at your ID, your shop and your stock, and
          keeps only a note that the check was done. Phone numbers aren&rsquo;t needed: Munshi calls the WhatsApp number of your store.
        </p>
        <button className="btn btn-primary" disabled={working}>{working ? "Sending…" : "Ask for the identity check"}</button>
      </fieldset>
    </form>
  );
}
