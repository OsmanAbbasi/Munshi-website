// Checkout sends the price the buyer was shown (only to compare) and shows "Price updated" with the
// current prices when a sale started or ended; the browser never works out a sale price.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");

test("checkout sends the shown price and refreshes the prices on \"price_changed\"", async () => {
  const form = await read("../app/components/CheckoutForm.tsx");
  assert.match(form, /expected_unit_price: item\.unit_price/);
  assert.match(form, /failed\.some\(\(o\) => o\.error === "price_changed"\)[\s\S]*previewCheckout\(cart\)/);
  const actions = await read("../app/checkout/actions.ts");
  assert.match(actions, /never used as a price/);
  assert.match(await read("../lib/accounts/text.ts"), /price_changed: "Price updated:/);
});

test("no sale price is worked out in the browser", async () => {
  for (const file of ["../app/components/CheckoutForm.tsx", "../app/cart/page.tsx", "../app/components/ProductCard.tsx"]) {
    const source = await read(file);
    assert.doesNotMatch(source, /percent_off\s*\*|\*\s*\(1\s*-|bulk_percent\s*\/\s*100/, file);
  }
});
