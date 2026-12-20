"use client";
import { useActionState, useState } from "react";
import { saveFaq, type FormState } from "../../seller/dashboard/actions";
import { errorText } from "../../../lib/accounts/text";
import { DASHBOARD_TEXT as T } from "../../../lib/seller/text";
import type { Faq } from "../../../lib/seller/api";

const FIELDS = [
  ["delivery_areas", 500, 2],
  ["delivery_time", 300, 2],
  ["return_policy", 1000, 4],
  ["warranty", 1000, 3],
] as const;

export default function FaqForm({ faq, readOnly }: { faq: Faq; readOnly: boolean }) {
  const [state, act, working] = useActionState<FormState, FormData>(saveFaq, {});
  const [rows, setRows] = useState(Math.min(20, Math.max(1, faq.qa.length + 1)));
  return (
    <form action={act} className="account-form dashboard-form">
      {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
      {state.saved ? <p className="notice" role="status">{T.faq.saved}</p> : null}
      <fieldset disabled={readOnly}>
        {FIELDS.map(([name, max, lines]) => (
          <label key={name}>
            {T.faq[name]}
            <textarea className="input" name={name} rows={lines} maxLength={max} defaultValue={faq[name] || ""} />
          </label>
        ))}
        <label className="check-row">
          <input type="checkbox" name="change_of_mind_returns" defaultChecked={faq.change_of_mind_returns === true} />
          I accept change-of-mind returns (the buyer simply changed their mind)
        </label>
        <p className="muted">Your returns policy and this choice are shown on your store page and product pages.</p>
        <h2>{T.faq.questions}</h2>
        {Array.from({ length: rows }, (_, i) => (
          <div className="qa-pair" key={i}>
            <label>
              {T.faq.question(i + 1)}
              <input className="input" name={`q${i}`} maxLength={200} defaultValue={faq.qa[i]?.q || ""} />
            </label>
            <label>
              {T.faq.answer}
              <textarea className="input" name={`a${i}`} rows={2} maxLength={1000} defaultValue={faq.qa[i]?.a || ""} />
            </label>
          </div>
        ))}
        {rows < 20 ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows(rows + 1)}>+ {T.faq.question(rows + 1)}</button> : null}
      </fieldset>
      {readOnly ? null : <button className="btn btn-primary" disabled={working}>{T.faq.save}</button>}
    </form>
  );
}
