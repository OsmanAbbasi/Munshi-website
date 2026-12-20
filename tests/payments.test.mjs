// Payments: checkout choices, account details only on the buyer's own
// confirmed order, private proof uploads, the store's payment pages and the safety line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");

test("checkout offers each store's methods by label and states the safety line", async () => {
  const form = await read("../app/components/CheckoutForm.tsx");
  assert.match(form, /name=\{`pay_\$\{store\.seller_id\}`\}/);
  assert.match(form, /\{option\.label\}/);
  assert.doesNotMatch(form, /account_number/, "no account numbers at checkout");
  assert.match(form, /<p className="safety-line">\{SAFETY_LINE\}<\/p>/);
  const text = await read("../lib/orders/text.ts");
  assert.match(text, /SAFETY_LINE = "Munshi never asks for card numbers, PINs, one-time codes or passwords\. Never share them with anyone\."/);
  assert.match(await read("../app/checkout/actions.ts"), /UUID\.test\(store\) && \(method === null \|\| UUID\.test\(String\(method\)\)\)/);
});

test("the buyer sees account details only from the service (after confirmation), uploads proof privately, and sees the safety line", async () => {
  const page = await read("../app/orders/[orderId]/page.tsx");
  assert.match(page, /\{payment \? \(/); assert.match(page, /T\.orders\.payAfterConfirm/);
  assert.match(page, /<ProofUpload orderId=\{order\.id\} \/>/);
  assert.match(page, /<p className="safety-line">\{SAFETY_LINE\}<\/p>/);
  const upload = await read("../app/components/ProofUpload.tsx");
  assert.match(upload, /uploadToSignedUrl\(ticket\.path, ticket\.token, file/, "a one-time link, never a key");
  assert.doesNotMatch(upload, /SERVICE_ROLE|service_role|sb_secret/i);
  const actions = await read("../app/orders/actions.ts");
  assert.match(actions, /processPhoto\(transfer\.data\.source_url, transfer\.data\.target_url, "proof"\)/, "decoded and re-encoded on this server");
  assert.match(await read("../lib/seller/images.ts"), /kind === "proof" \? 2000/);
});

test("the store manages methods, sees proofs by signed link and marks paid or asks again", async () => {
  const methods = await read("../app/components/seller/PaymentMethods.tsx");
  assert.match(methods, /\["bank_transfer", "jazzcash", "easypaisa"\]/);
  assert.doesNotMatch(methods, /type="password"|name="pin"/i);
  assert.match(await read("../app/seller/dashboard/payments/page.tsx"), /Munshi never collects or holds buyers’ money/, "still said to stores without Munshi Protected");
  const order = await read("../app/seller/dashboard/orders/[orderId]/page.tsx");
  assert.match(order, /<PaymentActions orderId=\{order\.id\} paymentStatus=\{order\.payment_status\} \/>/);
  const actions = await read("../app/components/seller/PaymentActions.tsx");
  assert.match(actions, /name="reason" maxLength=\{300\} required/);
  assert.match(await read("../lib/seller/text.ts"), /payment_methods: \{ label: "Payment methods", href: "\/seller\/dashboard\/payments" \}/);
});
