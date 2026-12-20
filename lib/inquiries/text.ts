// Interface text for questions through Munshi. English first; kept
// out of components so it can be translated to Urdu later.

export const NOTICE = "Messages go through Munshi for your safety. Contact details are hidden.";

export const INQUIRY_TEXT = {
  ask: {
    title: "Ask about this product",
    intro: "Munshi answers from the listing and the store's details. If it can't, it asks the store for you and tells you their answer.",
    label: "Your question",
    placeholder: "For example: Does it come in another colour? How long is delivery to Karachi?",
    notify: "Also send me the answer on WhatsApp",
    send: "Ask",
    sending: "Sending…",
    sent: (code: string) => `Sent (${code}). Munshi is checking now; the answer appears on your questions page.`,
    warned: "Contact details in your question were hidden. Please keep conversations on Munshi.",
    open: "See your question",
    signIn: "Sign in to ask the store a question",
  },
  list: {
    title: "Your questions",
    none: "You haven't asked any questions yet. Use “Ask about this product” on a product page.",
    storeTitle: "Questions",
    storeNone: "No questions yet. When Munshi can't answer a buyer from your listing or FAQ, the question appears here and on WhatsApp.",
    waiting: (n: number) => `${n} question${n === 1 ? "" : "s"} waiting for your answer.`,
    all: "All",
    open: "Open",
  },
  thread: {
    back: "Your questions",
    storeBack: "Questions",
    you: "You",
    store: "Store",
    buyer: "Buyer",
    munshi: "Munshi",
    pending: "Munshi is checking this…",
    hidden: "Contact details were hidden.",
    toMunshi: "Answered by Munshi",
    toStore: "Sent to the store",
    replyLabel: "Your message",
    answerLabel: "Your answer",
    send: "Send",
    sent: "Sent.",
    checking: "Sent for a quick check. It reaches the buyer in a moment.",
    warned: "Contact details in your message were hidden. Repeated attempts are reviewed by Munshi.",
    close: "Close this question",
    closed: "This question is closed. Ask a new one from the product page.",
    whatsappHint: (code: string) => `You can also answer on WhatsApp: reply to Munshi's message, or write ${code} your answer.`,
    product: "Product",
  },
};

export const STATUS_LABELS: Record<string, string> = {
  open: "Munshi is checking",
  answered_by_munshi: "Answered by Munshi",
  awaiting_seller: "Waiting for the store",
  answered_by_seller: "The store answered",
  closed: "Closed",
};
export const STORE_STATUS_LABELS: Record<string, string> = {
  awaiting_seller: "Waiting for your answer",
  answered_by_seller: "Answered",
  closed: "Closed",
};
