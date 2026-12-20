// One question's messages. Each side sees the other side's messages
// only as Munshi delivered them, with contact details hidden.
import { formatDate } from "../../lib/orders/text";
import { INQUIRY_TEXT } from "../../lib/inquiries/text";
import type { InquiryMessage } from "../../lib/inquiries/api";

const T = INQUIRY_TEXT.thread;

export default function QuestionThread({ messages, viewer }: { messages: InquiryMessage[]; viewer: "buyer" | "seller" }) {
  const who = (sender: InquiryMessage["sender"]) =>
    sender === viewer ? T.you : sender === "munshi" ? T.munshi : sender === "seller" ? T.store : T.buyer;
  return (
    <ol className="question-thread">
      {messages.map((m) => (
        <li key={m.id} className={`question-message from-${m.sender}${m.sender === viewer ? " mine" : ""}`}>
          <p className="question-meta">
            <strong>{who(m.sender)}</strong> · {formatDate(m.created_at)}
            {viewer === "buyer" && m.sender === "buyer" && m.to ? ` · ${m.to === "store" ? T.toStore : T.toMunshi}` : ""}
          </p>
          <p className="question-text">{m.text}</p>
          {m.pending ? <p className="muted">{T.pending}</p> : null}
          {m.hidden && m.sender === viewer ? <p className="safety-line">{T.hidden}</p> : null}
        </li>
      ))}
    </ol>
  );
}
