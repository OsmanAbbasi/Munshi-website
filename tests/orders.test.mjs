// Checkout and orders: text helpers, the Server Actions'
// input checks, and the private/server-only structure of the order pages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import ts from "typescript";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const load = async (file, replacements = []) => {
  let source = await read(file);
  for (const [from, to] of replacements) source = source.replace(from, to);
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
};
const text = await load("../lib/orders/text.ts");

test("order text: rupees, Pakistan time, status labels", () => {
  assert.equal(text.rupees(13250), "Rs 13,250");
  assert.equal(text.rupees("662.50"), "Rs 662.5");
  assert.equal(text.statusLabel("placed"), "Waiting for the store");
  assert.equal(text.STORE_STATUS_LABELS.placed, "New: confirm or cancel");
  assert.match(text.formatDate("2026-11-22T19:30:00Z"), /23 Nov 2026, 00:30/);
  assert.equal(text.ORDER_TEXT.fees.rule(0.05, 50, "1 March 2027"), "5% of the order amount (delivery charges excluded), at least Rs 50 per order. No fees on orders confirmed before 1 March 2027.");
});

test("checkout actions accept only clean cart lines and a request id; the buyer comes from the session", async () => {
  const calls = [];
  const actions = await load("../app/checkout/actions.ts", [
    ['"use server";', ""],
    [/import \{ ordersCall[^\n]+\n/, "const ordersCall = async (path, payload) => { globalThis.__calls.push([path, payload]); return { ok: true, data: { orders: [] } }; };\n"],
  ]);
  globalThis.__calls = calls;
  const id = "20000000-0000-4000-8000-000000000001";
  const request = "50000000-0000-4000-8000-000000000001";
  assert.deepEqual(await actions.previewCheckout([{ product_id: id, quantity: 0 }]), { ok: false, error: "invalid_request" });
  assert.deepEqual(await actions.previewCheckout([{ product_id: "x", quantity: 1 }]), { ok: false, error: "invalid_request" });
  await actions.placeOrders({ request_id: request, items: [{ product_id: id, quantity: 2 }], address: { recipient_name: "Ali", phone: "0300", address_line: "House 4", city: "Lahore" }, notify: true, buyer_id: "forged" });
  const [path, payload] = calls.at(-1);
  assert.equal(path, "buyer/orders/place");
  assert.equal("buyer_id" in payload, false, "never sent: the catalogue service reads the buyer from the token");
  assert.deepEqual(payload.items, [{ product_id: id, quantity: 2 }]);
  assert.equal(payload.save_address, true);
  assert.deepEqual(await actions.placeOrders({ request_id: "x", items: [{ product_id: id, quantity: 1 }] }), { ok: false, error: "invalid_request" });
  delete globalThis.__calls;
});

test("order pages are private, signed-in only, and hold no service key", async () => {
  for (const page of ["../app/checkout/page.tsx", "../app/orders/page.tsx", "../app/orders/[orderId]/page.tsx"]) {
    const source = await read(page);
    assert.match(source, /PRIVATE_PAGE/, page);
    assert.doesNotMatch(source, /SERVICE_ROLE|service_role|sb_secret/i, page);
  }
  assert.match(await read("../app/checkout/page.tsx"), /if \(!\(await currentAccount\(\)\)\)[\s\S]*\/signin\?next=\/checkout/);
  assert.match(await read("../lib/orders/api.ts"), /import "server-only";/);
  assert.match(await read("../app/checkout/actions.ts"), /^"use server";/);
  await assert.rejects(access(new URL("../app/api/checkout/prepare/route.ts", import.meta.url)), "the WhatsApp handoff route is gone");
});

test("the store sees buyer contact details only from the service's delivery block, and the city before that", async () => {
  const page = await read("../app/seller/dashboard/orders/[orderId]/page.tsx");
  assert.match(page, /\{delivery \? \(/);
  assert.match(page, /\{T\.city\}: \{order\.delivery_city/);
  assert.doesNotMatch(page, /recipient_phone|delivery_address/, "no raw contact columns are read");
  const list = await read("../app/seller/dashboard/orders/page.tsx");
  assert.doesNotMatch(list, /phone|address_line|recipient/i, "the list shows the city only");
  const actions = await read("../app/components/seller/OrderActions.tsx");
  assert.match(actions, /status === "placed" \? \(\s*<ActionForm orderId=\{orderId\} action="confirm"/);
  assert.match(actions, /name="reason" maxLength=\{300\} required/);
});

test("checkout: one order per store, cash on delivery, WhatsApp updates by consent, cart keeps what was not ordered", async () => {
  const form = await read("../app/components/CheckoutForm.tsx");
  assert.match(form, /const \[requestId\] = useState\(\(\) => crypto\.randomUUID\(\)\)/, "a retry never places a second order");
  assert.match(form, /name="notify" defaultChecked/);
  assert.match(form, /store\?\.items\.forEach\(\(item\) => removeItem\(item\.product_id\)\)/);
  const call = form.slice(form.indexOf("await placeOrders({"), form.indexOf("});", form.indexOf("await placeOrders({")));
  assert.doesNotMatch(call, /price|total/, "no prices are sent from the browser");
  assert.match(text.ORDER_TEXT.checkout.privacy, /only after it confirms/);
});
