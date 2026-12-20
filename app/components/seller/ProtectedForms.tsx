"use client";
// The store's payout account (shown again only as title, bank and last four) and the on/off
// switch with the current terms.
import { useActionState } from "react";
import { saveProtectedPayout, setProtected, type FormState } from "../../seller/dashboard/actions";
import { errorText } from "../../../lib/accounts/text";
import type { SellerProtected } from "../../seller/dashboard/protected/page";

export default function ProtectedForms({ data }: { data: SellerProtected }) {
  const [payout, savePayout, savingPayout] = useActionState<FormState, FormData>(saveProtectedPayout, {});
  const [toggle, runToggle, toggling] = useActionState<FormState, FormData>(setProtected, {});
  return (
    <>
      <section className="dashboard-card">
        <h2>Where Munshi pays you</h2>
        {data.payout ? <p>{data.payout.account_title} · {data.payout.bank_name} · ending {data.payout.last4}</p> : <p className="muted">No payout account yet.</p>}
        <form action={savePayout} className="account-form dashboard-form">
          <label>Account title<input className="input" name="account_title" required minLength={2} maxLength={80} /></label>
          <label>Bank or wallet<input className="input" name="bank_name" required minLength={2} maxLength={80} placeholder="For example: Meezan Bank, JazzCash" /></label>
          <label>IBAN, account or wallet number<input className="input" name="account_number" required minLength={6} maxLength={40} autoComplete="off" /></label>
          <p className="muted">Kept sealed. Only Munshi&rsquo;s payout team sees the full number. Munshi never asks for PINs, passwords or one-time codes.</p>
          <button className="btn btn-primary btn-sm" disabled={savingPayout}>{data.payout ? "Change payout account" : "Save payout account"}</button>
          {payout.error ? <p className="form-error" role="alert">{errorText(payout.error)}</p> : null}
          {payout.saved ? <p className="notice" role="status">Saved.</p> : null}
        </form>
      </section>
      <section className="dashboard-card">
        {data.enabled ? (
          <form action={runToggle} className="account-form dashboard-form">
            <input type="hidden" name="enabled" value="off" />
            <button className="btn btn-ghost btn-sm danger" disabled={toggling}>Turn Munshi Protected off</button>
            {data.open_orders ? <p className="muted">{data.open_orders} Protected {data.open_orders === 1 ? "order is" : "orders are"} still open.</p> : null}
          </form>
        ) : data.switch_on && data.terms ? (
          <form action={runToggle} className="account-form dashboard-form">
            <h2>Munshi Protected terms (version {data.terms.version})</h2>
            <div className="terms-text">{data.terms.text}</div>
            <input type="hidden" name="enabled" value="on" />
            <input type="hidden" name="terms_version" value={data.terms.version} />
            <label className="check-row"><input type="checkbox" name="accept_terms" required /> I accept these terms</label>
            <button className="btn btn-primary" disabled={toggling || !data.payout}>Turn Munshi Protected on</button>
            {!data.payout ? <p className="muted">Add your payout account first.</p> : null}
          </form>
        ) : <p className="muted">Munshi Protected isn&rsquo;t open for new stores right now.</p>}
        {toggle.error ? <p className="form-error" role="alert">{errorText(toggle.error)}</p> : null}
        {toggle.saved ? <p className="notice" role="status">Saved. It applies to new orders.</p> : null}
      </section>
    </>
  );
}
