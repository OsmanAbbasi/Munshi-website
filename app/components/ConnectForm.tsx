"use client";
import { useActionState } from "react";
import { sendConnectRequest, type ConnectState } from "../connect/actions";
import { errorText } from "../../lib/accounts/text";
import { CONNECT_TEXT as T } from "../../lib/site-text";

export default function ConnectForm({ phone, name }: { phone: string; name: string | null }) {
  const [state, act, working] = useActionState<ConnectState, FormData>(sendConnectRequest, {});
  if (state.sent)
    return (
      <div className="notice" role="status">
        <p>{T.sent}</p>
        {state.sellerSupport ? (
          <p>
            {T.sellerSupport} <a href={`mailto:${state.sellerSupport}`}>{state.sellerSupport}</a>
          </p>
        ) : null}
      </div>
    );
  return (
    <form action={act} className="form-grid connect-form">
      <label>{T.fields.store_name}<input className="input" name="store_name" required minLength={2} maxLength={80} /></label>
      <label>{T.fields.website_url}<input className="input" name="website_url" type="url" required maxLength={200} placeholder="https://" /></label>
      <label>
        {T.fields.platform}
        <select className="input" name="platform" required defaultValue="woocommerce">
          {T.platforms.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>
        {T.fields.plan}
        <select className="input" name="plan" required defaultValue="pilot">
          {T.plans.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>{T.fields.contact_name}<input className="input" name="contact_name" required minLength={2} maxLength={80} defaultValue={name || ""} /></label>
      <label>{T.fields.phone}<input className="input" value={phone} readOnly aria-readonly="true" /></label>
      <label>{T.fields.email}<input className="input" name="email" type="email" maxLength={120} /></label>
      <label>{T.fields.message}<textarea className="input" name="message" rows={4} maxLength={1000} /></label>
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      <button className="btn btn-primary" disabled={working}>{working ? T.sending : T.send}</button>
    </form>
  );
}
