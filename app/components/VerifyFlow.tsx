"use client";
// Sign-in and registration by WhatsApp verification:
// details -> send the code to Munshi -> (sellers) choose a password -> signed in.
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { verificationFlow, type FlowState } from "../account/actions";
import { errorText, TEXT } from "../../lib/accounts/text";
import type { VerificationPurpose } from "../../lib/accounts/model";

type Props = { purpose: VerificationPurpose; initial: FlowState; next?: string };
type Live = "pending" | "verified" | "expired" | "failed" | "used";

export default function VerifyFlow({ purpose, initial, next }: Props) {
  const [state, act, working] = useActionState(verificationFlow, initial);
  // The latest status Munshi reported, for one code only.
  const [checked, setChecked] = useState<{ code: string; status: Live } | null>(null);
  const live: Live = checked && checked.code === state.code ? checked.status : "pending";
  const finishForm = useRef<HTMLFormElement>(null);

  const waiting = state.step === "verify" && live === "pending" && Boolean(state.code);
  const code = state.code;
  useEffect(() => {
    if (!waiting || !code) return;
    let stopped = false;
    const check = async () => {
      try {
        const response = await fetch("/api/account/verification", { cache: "no-store" });
        const { status } = await response.json();
        if (stopped || status === "pending" || status === "unknown") return;
        setChecked({ code, status: status === "none" ? "expired" : status });
      } catch {
        /* keep waiting */
      }
    };
    const timer = setInterval(check, 3000);
    const first = setTimeout(check, 1000);
    return () => {
      stopped = true;
      clearInterval(timer);
      clearTimeout(first);
    };
  }, [waiting, code]);

  // Verified: buyers are signed in at once; sellers move to the password step.
  useEffect(() => {
    if (state.step === "verify" && live === "verified") finishForm.current?.requestSubmit();
  }, [live, state.step]);

  const error = state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null;

  if (state.step === "password") {
    return (
      <form action={act} className="account-form">
        <input type="hidden" name="intent" value="finish" />
        <h2>{TEXT.seller.choosePassword}</h2>
        <p className="muted">{purpose === "password_reset" ? TEXT.seller.resetIntro : TEXT.seller.choosePasswordIntro}</p>
        {error}
        <label>
          {purpose === "password_reset" ? TEXT.newPasswordLabel : TEXT.passwordLabel}
          <input className="input" type="password" name="password" autoComplete="new-password" minLength={8} required />
          <small>{TEXT.passwordHint}</small>
        </label>
        <label>
          {TEXT.confirmPasswordLabel}
          <input className="input" type="password" name="confirm" autoComplete="new-password" minLength={8} required />
        </label>
        <button className="btn btn-primary" disabled={working}>{working ? TEXT.working : TEXT.continue}</button>
      </form>
    );
  }

  if (state.step === "verify") {
    const ended = live === "expired" || live === "failed" || live === "used";
    return (
      <div className="account-form verify-step">
        <h2>{TEXT.verify.title}</h2>
        {error}
        {ended ? <p className="form-error" role="alert">{errorText(live === "failed" ? "verification_failed" : live === "used" ? "verification_used" : "verification_expired")}</p> : null}
        <ol className="verify-steps">
          {TEXT.verify.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <p className="verify-code" aria-label={TEXT.verify.codeLabel}>{state.code}</p>
        <a className="btn btn-whatsapp btn-lg" href={state.link} target="_blank" rel="noreferrer">{TEXT.verify.send}</a>
        <p className="muted">{TEXT.verify.expires} {TEXT.verify.why}</p>
        <p className="verify-status" aria-live="polite">{live === "verified" ? TEXT.verify.verified : ended ? "" : TEXT.verify.waiting}</p>
        <form action={act} ref={finishForm} hidden>
          <input type="hidden" name="intent" value="finish" />
          <button type="submit">{TEXT.continue}</button>
        </form>
        <form action={act}>
          <input type="hidden" name="intent" value="restart" />
          <button className="btn btn-ghost btn-sm" disabled={working}>{TEXT.verify.restart}</button>
        </form>
      </div>
    );
  }

  return (
    <form action={act} className="account-form">
      {error}
      <input type="hidden" name="intent" value="start" />
      <input type="hidden" name="purpose" value={purpose} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {purpose === "buyer_signin" ? (
        <label>
          {TEXT.nameLabel}
          <input className="input" name="name" autoComplete="name" maxLength={80} required />
        </label>
      ) : null}
      {purpose === "seller_register" ? (
        <label>
          {TEXT.storeNameLabel}
          <input className="input" name="store_name" autoComplete="organization" maxLength={80} required />
        </label>
      ) : null}
      <label>
        {TEXT.phoneLabel}
        <input className="input" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" maxLength={32} required />
        <small>{TEXT.phoneHint}</small>
      </label>
      {purpose === "seller_register" ? (
        <label className="check">
          <input type="checkbox" name="terms" value="accepted" required /> {TEXT.seller.terms} (
          <Link href="/seller/terms" target="_blank">{TEXT.seller.termsLink}</Link>)
        </label>
      ) : null}
      <button className="btn btn-primary" disabled={working}>{working ? TEXT.working : TEXT.continue}</button>
    </form>
  );
}
