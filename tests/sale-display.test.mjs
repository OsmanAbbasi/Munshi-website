// Sales shown to buyers and the seller's Sales tab. Values come from the database and are only checked
// and put into words here; the cart and the product page ask the server for a quantity's price.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const load = async (file) => {
  const source = await readFile(new URL(file, import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
};
const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const m = await load("../lib/sale-model.ts");
const seller = await load("../lib/seller/sales.ts");
const ends = "2026-12-18T18:59:00Z";
const row = (extra = {}) => ({ product_id: "p", price: 3000, sale_price: 2400, was_price: 3000, percent_off: 20, sale_label: "20% off", sale_ends_at: ends, sale_type: "percent", sale_name: "Winter sale", ...extra });

test("sale rows: checked values; a sale price not below the normal price, a bad date or a bulk offer's price are handled", () => {
  assert.deepEqual(m.saleFromRow(row()), { price: 3000, sale_price: 2400, was_price: 3000, percent_off: 20, label: "20% off", ends_at: ends, name: "Winter sale", type: "percent", bulk_min_qty: null, bulk_percent: null });
  assert.equal(m.saleFromRow(row({ sale_price: 3000 })), null);
  assert.equal(m.saleFromRow(row({ sale_ends_at: "soon" })), null);
  assert.equal(m.saleFromRow(row({ was_price: 2400 })).was_price, null, "no crossed-out price when not higher");
  const bulk = m.saleFromRow(row({ sale_type: "bulk", sale_price: 3000, was_price: null, percent_off: 0, sale_label: "Buy 3+, save 10%", bulk_min_qty: 3, bulk_percent: 10 }));
  assert.deepEqual([bulk.sale_price, bulk.label, bulk.bulk_min_qty], [3000, "Buy 3+, save 10%", 3]);
  assert.equal(m.cardPrice(3000, bulk), 3000, "a bulk offer shows the normal price on cards");
  assert.equal(m.cardPrice(3000, m.saleFromRow(row())), 2400);
});

test("store ribbon and pill: the biggest discount and its end, else the bulk offer", () => {
  const a = m.saleFromRow(row({ percent_off: 20 }));
  const b = m.saleFromRow(row({ percent_off: 35, sale_price: 1950, sale_ends_at: "2026-12-20T10:00:00Z" }));
  const bulk = m.saleFromRow(row({ sale_type: "bulk", sale_price: 3000, sale_label: "Buy 3+, save 10%", bulk_min_qty: 3, bulk_percent: 10 }));
  assert.equal(m.ribbonText(m.storeSale([a, b, bulk])), "up to 35% off · ends 20 Dec");
  assert.equal(m.ribbonText(m.storeSale([bulk])), "Buy 3+, save 10% · ends 18 Dec");
  assert.equal(m.storeSale([null, undefined]), null);
  const map = m.salesBySeller([{ seller_id: "s1", sale: a }, { seller_id: "s2", sale: null }]);
  assert.deepEqual([map.has("s1"), map.has("s2")], [true, false]);
  assert.equal(m.saleEndText(ends), "18 Dec, 11:59 pm");
});

test("line prices from the server only; the seller's sale words", () => {
  assert.deepEqual(m.lineFromRow({ unit_price_original: 1000, unit_price_paid: 900, label: "Buy 3+, save 10%", bulk_min_qty: 3 }), { unit_price_original: 1000, unit_price_paid: 900, label: "Buy 3+, save 10%", bulk_min_qty: 3 });
  assert.equal(m.lineFromRow({ unit_price_original: 1000, unit_price_paid: 1200 }), null);
  assert.equal(seller.saleSummary({ type: "percent", scope: "all", default_value: 20, bulk_min_qty: null, bulk_percent: null, product_count: 12, categories: [] }), "20% off · whole store · 12 products");
  assert.equal(seller.saleSummary({ type: "bulk", scope: "categories", default_value: null, bulk_min_qty: 3, bulk_percent: 10, product_count: 1, categories: ["Toys"] }), "Buy 3+, save 10% · Toys · 1 product");
  assert.equal(seller.HELP_TEXT, "Sales can last up to 14 days. A product's price must stay the same for 7 days before it can go on sale, and you can't raise its price during a sale.");
  assert.equal(seller.fromLocalInput("2026-12-10T09:00"), "2026-12-10T04:00:00.000Z");
  assert.equal(seller.toLocalInput("2026-12-10T04:00:00.000Z"), "2026-12-10T09:00");
});

test("where sales show, and that the browser never works out a sale price", async () => {
  const card = await read("../app/components/ProductCard.tsx");
  assert.match(card, /<SaleTag label=\{sale\.label\} className="card-sale-tag" \/>/);
  assert.match(card, /endsSoon\(sale\.ends_at\) \? <SaleCountdown/);
  assert.match(await read("../app/products/[id]/page.tsx"), /product\.sale \? <ProductSaleBox/);
  assert.match(await read("../app/store/[slug]/page.tsx"), /store-sale-ribbon/);
  assert.match(await read("../app/stores/page.tsx"), /sale-on-pill/);
  assert.match(await read("../app/page.tsx"), /sale-on-pill/);
  const cart = await read("../app/context/CartContext.tsx");
  assert.match(cart, /if \(prices\[id\]\) return prices\[id\]\.unit_price_paid;/);
  assert.match(cart, /body: JSON\.stringify\(\{ ids: ids\.slice\(offset, offset \+ 100\), quantities \}\)/);
  assert.match(await read("../app/api/catalog/resolve/route.ts"), /linePrices\(lines, result\.data\)/);
  assert.match(await read("../app/components/ShoppingItemRow.tsx"), /Now on sale/);
  assert.match(await read("../app/components/SavedListPage.tsx"), /You save/);
  for (const file of ["../app/components/ProductActions.tsx", "../app/components/ShoppingItemRow.tsx", "../app/context/CartContext.tsx", "../app/components/ProductCard.tsx"]) {
    assert.doesNotMatch(await read(file), /bulk_percent\s*\)?\s*\/\s*100|\(100\s*-\s*\w+\.(bulk_percent|percent_off)\)/, file);
  }
  assert.match(await read("../lib/sales.ts"), /process\.env\.NODE_ENV === "development" && process\.env\.MUNSHI_SALE_MOCK === "1"/);
});

test("the Sales tab: steps, the preview with the skipped list, and joining only on the store's click", async () => {
  const wizard = await read("../app/components/seller/SaleWizard.tsx");
  for (const step of ["Name and type", "What is on sale", "Dates", "Preview", "Confirm"]) assert.ok(wizard.includes(`"${step}"`), step);
  assert.match(wizard, /REASON_TEXT\[x\.reason\]/);
  assert.match(wizard, /samples = \(preview\?\.included \|\| \[\]\)\.slice\(0, 3\)/);
  const row = await read("../app/components/seller/SaleRowActions.tsx");
  assert.match(row, /now join[\s\S]*Add them/);
  assert.match(row, /window\.confirm/);
  assert.match(await read("../app/seller/dashboard/layout.tsx"), /href="\/seller\/dashboard\/sales"/);
  assert.match(await read("../app/admin/layout.tsx"), /href="\/admin\/sales"/);
});
