"use client";
import { useActionState } from "react";
import { sellerSignIn } from "../account/actions";
import { errorText, TEXT } from "../../lib/accounts/text";

export default function SellerSignInForm() {
  const [state, act, working] = useActionState(sellerSignIn, {});
  return (
    <form action={act} className="account-form">
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      <label>
        {TEXT.phoneLabel}
        <input className="input" name="phone" type="tel" inputMode="tel" autoComplete="username" placeholder="0300 1234567" maxLength={32} required />
      </label>
      <label>
        {TEXT.passwordLabel}
        <input className="input" name="password" type="password" autoComplete="current-password" required />
      </label>
      <button className="btn btn-primary" disabled={working}>{working ? TEXT.working : TEXT.signIn}</button>
    </form>
  );
}
