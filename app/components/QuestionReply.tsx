"use client";
// Reply to a question, as the buyer or the store.
import { useActionState, useTransition } from "react";
import { replyToQuestion, closeQuestion, type ReplyState } from "../questions/actions";
import { answerQuestion, closeStoreQuestion, type AnswerState } from "../seller/dashboard/actions";
import { errorText } from "../../lib/accounts/text";
import { INQUIRY_TEXT, NOTICE } from "../../lib/inquiries/text";

const T = INQUIRY_TEXT.thread;

export default function QuestionReply({ inquiryId, role }: { inquiryId: string; role: "buyer" | "seller" }) {
  const send = role === "buyer" ? replyToQuestion.bind(null, inquiryId) : answerQuestion.bind(null, inquiryId);
  const [state, action, sending] = useActionState<ReplyState & AnswerState, FormData>(send, {});
  const [closing, startClosing] = useTransition();
  return (
    <div className="question-reply">
      <form action={action} className="ask-form">
        <label>
          {role === "buyer" ? T.replyLabel : T.answerLabel}
          <textarea className="input" name="text" rows={3} maxLength={1000} required />
        </label>
        {state.error ? <p className="form-error" role="alert">{errorText(state.error)}</p> : null}
        {state.sent ? <p className="muted" role="status">{role === "seller" && state.delivered === false ? T.checking : T.sent}</p> : null}
        {state.warned ? <p className="safety-line">{T.warned}</p> : null}
        <div className="order-actions">
          <button className="btn btn-primary btn-sm" disabled={sending}>{T.send}</button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={closing}
            onClick={() => startClosing(async () => { await (role === "buyer" ? closeQuestion(inquiryId) : closeStoreQuestion(inquiryId)); })}
          >
            {T.close}
          </button>
        </div>
      </form>
      <p className="chat-notice">{NOTICE}</p>
    </div>
  );
}
