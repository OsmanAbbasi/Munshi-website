"use client";
// "Ask about this product". Munshi answers from the
// listing and the store's FAQ, or asks the store; nobody gets the other side's number.
import Link from "next/link";
import { useActionState } from "react";
import { askQuestion, type AskState } from "../questions/actions";
import { errorText } from "../../lib/accounts/text";
import { INQUIRY_TEXT, NOTICE } from "../../lib/inquiries/text";

const T = INQUIRY_TEXT.ask;

export default function AskQuestion({ productId, signedIn }: { productId: string; signedIn: boolean }) {
  const [state, action, sending] = useActionState<AskState, FormData>(askQuestion.bind(null, productId), {});
  return (
    <section className="ask-question dashboard-card" aria-labelledby="ask-question-title">
      <h2 id="ask-question-title">{T.title}</h2>
      <p className="muted">{T.intro}</p>
      {!signedIn ? (
        <Link className="btn btn-ghost" href={`/signin?next=${encodeURIComponent(`/products/${productId}`)}`}>{T.signIn}</Link>
      ) : state.inquiryId ? (
        <div role="status">
          <p>{T.sent(state.code || "")}</p>
          {state.warned ? <p className="safety-line">{T.warned}</p> : null}
          <Link className="btn btn-ghost btn-sm" href={`/questions/${state.inquiryId}`}>{T.open}</Link>
        </div>
      ) : (
        <form action={action} className="ask-form">
          <label>
            {T.label}
            <textarea className="input" name="question" rows={3} minLength={2} maxLength={1000} required placeholder={T.placeholder} />
          </label>
          <label className="checkbox"><input type="checkbox" name="notify" defaultChecked /> {T.notify}</label>
          {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
          <button className="btn btn-primary btn-sm" disabled={sending}>{sending ? T.sending : T.send}</button>
        </form>
      )}
      <p className="chat-notice">{NOTICE}</p>
    </section>
  );
}
