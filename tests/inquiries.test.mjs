// Questions through Munshi: the product page's ask box, the buyer's
// and the store's question pages, the safety notice, and no seller contact anywhere.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");

test("the product page asks through Munshi, signed in, with the safety notice", async () => {
  const page = await read("../app/products/[id]/page.tsx");
  assert.match(page, /<AskQuestion productId=\{product\.id\} signedIn=\{Boolean\(account\)\} \/>/);
  const ask = await read("../app/components/AskQuestion.tsx");
  assert.match(ask, /askQuestion\.bind\(null, productId\)/);
  assert.match(ask, /<p className="chat-notice">\{NOTICE\}<\/p>/);
  assert.match(ask, /\/signin\?next=/);
  assert.match(await read("../lib/inquiries/text.ts"), /NOTICE = "Messages go through Munshi for your safety\. Contact details are hidden\."/);
  const actions = await read("../app/questions/actions.ts");
  assert.match(actions, /"buyer\/inquiries\/ask"/);
  assert.doesNotMatch(actions, /SERVICE_ROLE|service_role|sb_secret|seller_id|whatsapp_number|contact_number/i, "no keys and no trusted ids from the browser");
});

test("threads show only what the service delivered; the store answers from the dashboard", async () => {
  const thread = await read("../app/components/QuestionThread.tsx");
  assert.match(thread, /\{m\.text\}/);
  assert.doesNotMatch(thread, /body_original|phone|whatsapp/i);
  const reply = await read("../app/components/QuestionReply.tsx");
  assert.match(reply, /replyToQuestion\.bind\(null, inquiryId\) : answerQuestion\.bind\(null, inquiryId\)/);
  assert.match(await read("../app/seller/dashboard/actions.ts"), /"seller\/inquiries\/reply"/);
  assert.match(await read("../app/seller/dashboard/layout.tsx"), /href="\/seller\/dashboard\/questions"/);
  assert.match(await read("../app/seller/dashboard/questions/[id]/page.tsx"), /<QuestionThread messages=\{messages\} viewer="seller" \/>/);
  assert.match(await read("../app/questions/[id]/page.tsx"), /<QuestionThread messages=\{messages\} viewer="buyer" \/>/);
  assert.match(await read("../app/components/Navbar.tsx"), /\["\/questions", "Your questions"\]/);
});
