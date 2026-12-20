import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import ts from "typescript";
const url = (source) =>
  `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString("base64")}`;
const taxonomyUrl = url(
  await readFile(new URL("../lib/taxonomy.ts", import.meta.url), "utf8"),
);
const modelUrl = url(
  (
    await readFile(new URL("../lib/catalog-model.ts", import.meta.url), "utf8")
  ).replace(/["']\.\/taxonomy["']/, JSON.stringify(taxonomyUrl)),
);
const model = await import(modelUrl);
const catalogSource = (await readFile(new URL("../lib/catalog.ts", import.meta.url), "utf8"))
  .replace('import "server-only";', "")
  .replace('import { createClient } from "@supabase/supabase-js";', 'const createClient = () => { throw new Error("Unexpected network request"); };')
  .replace('import { cache } from "react";', 'const cache = (fn) => fn;')
  .replace('"./catalog-model"', JSON.stringify(modelUrl))
  .replace('import { withSales } from "./sales";', "const withSales = async (products) => products;") // No sales in these tests
  .replace('import { instanceMemo } from "./memo";', "const instanceMemo = (load) => load;");
const catalogAdapter = await import(url(`${catalogSource}\nexport { sellerFromRow };`));

test("stores expose a name and own store picture only, never a contact number", () => {
  const id = "10000000-0000-4000-8000-000000000001";
  const picture = `https://proj.supabase.co/storage/v1/object/public/product-images/${id}/web-1.webp`;
  const row = { id, store_name: "Shop", avatar_url: picture, contact_number: "+92 (300) 123-4567", whatsapp_number: "private@lid" };
  const seller = catalogAdapter.sellerFromRow(row);
  assert.deepEqual(seller, { id, avatar_url: picture, store_name: "Shop" });
  for (const avatar_url of [
    null, "", "http://proj.supabase.co/storage/v1/object/public/product-images/" + id + "/a.webp",
    "https://evil.example/a.webp",
    "https://proj.supabase.co/storage/v1/object/public/product-images/10000000-0000-4000-8000-000000000002/a.webp",
    "https://proj.supabase.co/storage/v1/object/public/seller-uploads/" + id + "/a",
  ]) assert.equal(catalogAdapter.sellerFromRow({ ...row, avatar_url }).avatar_url, undefined, String(avatar_url));
  const catalogSource = readFileSync(new URL("../lib/catalog.ts", import.meta.url), "utf8");
  assert.doesNotMatch(catalogSource, /contact_number|public_whatsapp/, "contact numbers are never loaded");
});
const brandUrl = url(await readFile(new URL("../lib/brand.ts", import.meta.url), "utf8"));
const shoppingUrl = url(
  (
    await readFile(new URL("../lib/shopping.ts", import.meta.url), "utf8")
  )
    .replace(/["']\.\/catalog-model["']/, JSON.stringify(modelUrl))
    .replace(/["']\.\/brand["']/, JSON.stringify(brandUrl)),
);
const shopping = await import(shoppingUrl);
const sellerId = "10000000-0000-4000-8000-000000000001";
const sellerB = "10000000-0000-4000-8000-000000000002";
const id = "20000000-0000-4000-8000-000000000001";
const idB = "20000000-0000-4000-8000-000000000002";
const seller = {
  id: sellerId,
  store_name: "Shop & Sons",
};
const product = {
  id,
  seller_id: sellerId,
  sellers: seller,
  product_name: "Tote & scarf / سبز",
  retail_price: 1200,
  quantity: 2,
  image_urls: [],
  category: "Fashion",
  description: "",
  created_at: "",
};

test("legacy saved cart survives parsing without retaining private seller fields", () => {
  const raw = [
    {
      id,
      product_name: "Old name",
      retail_price: 900,
      quantity: 50,
      cartQty: 4,
      sellers: { store_name: "Old store", whatsapp_number: "private@lid" },
    },
  ];
  const saved = shopping.parseSavedItems(JSON.stringify(raw));
  assert.equal(saved[0].cartQty, 4);
  assert.equal(saved[0].id, id);
  assert.equal(JSON.stringify(saved).includes("private"), false);
  assert.equal(
    shopping.parseSavedItems(JSON.stringify([...raw, ...raw])).length,
    1,
  );
});
test("malformed storage is distinguishable from an empty list", () => {
  assert.throws(() => shopping.parseSavedItems("{bad"));
  assert.throws(() => shopping.parseSavedItems("{}"));
  assert.deepEqual(shopping.parseSavedItems(null), []);
});
test('canonical snapshot storage roundtrips do not cause cross-tab write churn', () => {
  const saved = [shopping.savedProduct(product, 2)];
  const serialized = JSON.stringify(saved);
  assert.equal(JSON.stringify(shopping.parseSavedItems(serialized)), serialized);
  assert.equal(JSON.stringify(shopping.reconcileSaved(shopping.parseSavedItems(serialized), [product])), serialized);
});
test("saved items refresh current identity, stock and price without deleting stale IDs", () => {
  const old = {
    ...shopping.savedProduct(product, 8),
    seller_id: sellerB,
    retail_price: 10,
  };
  const missing = { ...old, id: idB };
  const refreshed = shopping.reconcileSaved([old, missing], [product]);
  assert.equal(refreshed[0].cartQty, 2);
  assert.equal(refreshed[0].retail_price, 1200);
  assert.equal(refreshed[0].seller_id, sellerId);
  assert.equal(refreshed[1].id, idB);
  const items = shopping.shoppingItems(
    refreshed,
    { [id]: product, [idB]: null },
    "ready",
  );
  assert.equal(items[0].availability, "available");
  assert.equal(items[1].availability, "unavailable");
  assert.equal(
    shopping.shoppingItems(refreshed, { [id]: product }, "error")[0]
      .availability,
    "error",
  );
});
test("stock limits distinguish zero and unknown stock and reject fractional quantities", () => {
  assert.equal(shopping.clampQuantity(4, 2), 2);
  assert.equal(shopping.clampQuantity(4, 0), 0);
  assert.equal(shopping.clampQuantity(4, null), 4);
  assert.equal(shopping.clampQuantity(2.8, 20), 2);
});
test("groups use current seller relation instead of untrusted saved seller", () => {
  const item = {
    ...shopping.savedProduct(product),
    seller_id: sellerB,
    product,
    availability: "available",
  };
  assert.equal(shopping.groupCart([item])[0].sellerId, sellerId);
});
test("WhatsApp numbers are explicit international numbers only", () => {
  assert.equal(
    model.normalizeWhatsAppNumber(" +1 (202) 555-0101 "),
    "12025550101",
  );
  assert.equal(
    model.normalizeWhatsAppNumber("001 202 555 0102"),
    "12025550102",
  );
  for (const number of [
    "03001234567",
    "9234@lid",
    "+00123456789",
    "+12",
    "+1234567890123456",
    "+1 202 ext 4",
  ])
    assert.equal(model.normalizeWhatsAppNumber(number), null);
  assert.equal("approvedPublicContact" in model, false, "no seller contact helper remains");
});
