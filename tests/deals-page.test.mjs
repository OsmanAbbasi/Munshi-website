// The Deals page: filters, sorts and sections (tiers first), partner deals, and that everything about
// Deals disappears while the switch is off (404, no menu link, no chip, not in the sitemap).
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
const m = await load("../lib/deals-model.ts");
const NOW = Date.parse("2026-12-05T10:00:00Z");
const at = (h) => new Date(NOW + h * 3_600_000).toISOString();
const product = (id, { store = "s1", type = "percent", pct = 20, ends = 100, price = 1000, featured = false, verified = false } = {}) => ({
  id, seller_id: store, product_name: id, retail_price: price, sellers: { id: store, store_name: `Store ${store}`, featured, verified_badge: verified },
  sale: { price, sale_price: type === "bulk" ? price : price * (100 - pct) / 100, was_price: type === "bulk" ? null : price, percent_off: type === "bulk" ? 0 : pct, label: type === "bulk" ? "Buy 3+, save 10%" : `${pct}% off`,
    ends_at: at(ends), name: "Sale", type, bulk_min_qty: type === "bulk" ? 3 : null, bulk_percent: type === "bulk" ? 10 : null },
});

test("filters and sorts", () => {
  assert.deepEqual(m.parseFilters({ min: "30", soon: "1", sort: "price", family: "gaming", page: "2" }), { family: "gaming", min: 30, soon: true, bulk: false, partner: false, sort: "price", page: 2 });
  assert.deepEqual(m.parseFilters({ min: "33", sort: "weird", family: "../x" }), { family: "", min: 0, soon: false, bulk: false, partner: false, sort: "recommended", page: 1 });
  assert.equal(m.filtered(m.parseFilters({})), false);
  const products = [product("a", { pct: 10, ends: 10 }), product("b", { pct: 50, ends: 200, price: 2000 }), product("c", { type: "bulk", ends: 30 })];
  const deals = m.joinDeals(products.map((p, i) => ({ product_id: p.id, tier: 4, percent: p.sale.type === "bulk" ? 10 : p.sale.percent_off, sale_starts_at: at(-i), featured: false, verified: false })), products);
  const ids = (list) => list.map((d) => d.product.id);
  const f = (extra) => ({ ...m.parseFilters({}), ...extra });
  assert.deepEqual(ids(m.applyFilters(deals, f({ min: 20 }), () => "x", NOW)), ["b"]);
  assert.deepEqual(ids(m.applyFilters(deals, f({ soon: true }), () => "x", NOW)), ["a", "c"]);
  assert.deepEqual(ids(m.applyFilters(deals, f({ bulk: true }), () => "x", NOW)), ["c"]);
  assert.deepEqual(ids(m.applyFilters(deals, f({ sort: "discount" }), () => "x", NOW)), ["b", "a", "c"]);
  assert.deepEqual(ids(m.applyFilters(deals, f({ sort: "ending" }), () => "x", NOW)), ["a", "c", "b"]);
  assert.deepEqual(ids(m.applyFilters(deals, f({ sort: "price" }), () => "x", NOW)), ["a", "b", "c"], "lowest price: 900, then 1000 and 1000 (a bulk offer at its normal price) in the ranking order");
  assert.deepEqual(ids(m.applyFilters(deals, f({ family: "y" }), (p) => (p.id === "b" ? "y" : "x"), NOW)), ["b"]);
});

test("sections: tiers first (Featured and Verified, Featured, Verified, others), then nearest end or biggest discount; stores once", () => {
  const products = [
    product("plain-big", { store: "p", pct: 60, ends: 5 }),
    product("verified", { store: "v", pct: 20, ends: 20, verified: true }),
    product("featured", { store: "f", pct: 15, ends: 40, featured: true }),
    product("both", { store: "b", pct: 10, ends: 47, featured: true, verified: true }),
    product("late", { store: "p", pct: 30, ends: 300 }),
  ];
  const tier = { b: 1, f: 2, v: 3, p: 4 };
  const deals = m.joinDeals(products.map((p) => ({ product_id: p.id, tier: tier[p.seller_id], percent: p.sale.percent_off, sale_starts_at: at(0), featured: tier[p.seller_id] <= 2, verified: false })), products);
  assert.deepEqual(m.endingSoon(deals, NOW).map((d) => d.product.id), ["both", "featured", "verified", "plain-big"], "within 48 hours only");
  assert.deepEqual(m.biggest(deals).map((d) => d.product.id), ["both", "featured", "verified", "plain-big", "late"]);
  const stores = m.storesOnSale(deals);
  assert.deepEqual(stores.map((s) => [s.seller.id, s.upTo, s.featured]), [["b", 10, true], ["f", 15, true], ["v", 20, false], ["p", 60, false]]);
  assert.equal(stores.find((s) => s.seller.id === "p").count, 2);
  assert.equal(m.checkedAgo(at(-3), NOW), "checked 3 hours ago");
  assert.equal(m.checkedAgo(at(-0.25), NOW), "checked 15 min ago");
});

test("switch off: 404, no menu link, no chip, not in the sitemap; banners already refuse Deals links", async () => {
  assert.match(await read("../app/deals/page.tsx"), /if \(!\(await dealsEnabled\(\)\)\) notFound\(\);/);
  // A real 404 status: Proxy answers before the page starts streaming (a streamed page keeps 200).
  const proxy = await read("../proxy.ts");
  assert.match(proxy, /request\.nextUrl\.pathname === "\/deals"/);
  assert.match(proxy, /NextResponse\.rewrite\(new URL\("\/deals-not-found", request\.url\), \{ status: 404 \}\)/);
  assert.match(proxy, /matcher: \["\/deals", /);
  const nav = await read("../app/components/Navbar.tsx");
  assert.match(nav, /\{dealsEnabled \? \(\s*<Link href="\/deals"/);
  const connect = nav.indexOf('href="/connect"'); const deals = nav.indexOf('href="/deals"'); const about = nav.indexOf('href="/about"');
  assert.ok(connect < deals && deals < about, "after Connect, before About");
  assert.match(await read("../app/layout.tsx"), /<Navbar dealsEnabled=\{deals\} \/>/);
  assert.match(await read("../app/page.tsx"), /\{deals \? <Link className="deals-chip" href="\/deals">/);
  assert.match(await read("../app/sitemap.ts"), /\(await dealsEnabled\(\)\) \? \[\{ url: url\("\/deals"\)/);
  const deal = await read("../lib/deals.ts");
  assert.match(deal, /dev\(\) && process\.env\.MUNSHI_DEALS_ON === "1"/);
  assert.match(deal, /return false;/, "off on any failure");
});

test("partner deals: website name or logo, \"Price from\", both prices, a /go/ link, and no badges", async () => {
  const cards = await read("../app/components/DealCards.tsx");
  const partner = cards.slice(cards.indexOf("export function KonnectDealCard"));
  assert.match(partner, /Price from \{deal\.host\}/);
  assert.match(partner, /href=\{`\/go\/\$\{deal\.token\}`\}/);
  assert.doesNotMatch(partner, /VerifiedBadge|FeaturedTag|Protected/);
  assert.match(cards.slice(0, cards.indexOf("export function KonnectDealCard")), /<FeaturedTag on=\{store\.featured\} \/>/);
  const admin = await read("../app/components/admin/DealsReadiness.tsx");
  assert.match(await read("../app/admin/sales/page.tsx"), /<DealsReadiness r=\{r\} \/>/);
  for (const text of ["active sales", "stores with a sale", "products on sale", "Konnect deals available", "Suggested: switch on when at least 5 stores have a sale."]) assert.ok(admin.includes(text), text);
});
