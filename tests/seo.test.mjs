// SEO check for https://munshipk.com: icons Google can use, the homepage's WebSite and Organization,
// one canonical per page (never inherited from the layout), category pages in the sitemap, product titles
// "<product> price in Pakistan | Munshi Mart" and Product structured data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const compile = (source) =>
  ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const moduleUrl = (source) => `data:text/javascript;base64,${Buffer.from(compile(source)).toString("base64")}`;
const swap = (source, map) => Object.entries(map).reduce((s, [from, url]) => s.replaceAll(`"${from}"`, JSON.stringify(url)), source);

const brandUrl = moduleUrl(await read("../lib/brand.ts"));
const taxonomyUrl = moduleUrl(await read("../lib/taxonomy.ts"));
const saleUrl = moduleUrl(await read("../lib/sale-model.ts"));
const modelUrl = moduleUrl(swap(await read("../lib/catalog-model.ts"), { "./taxonomy": taxonomyUrl }));
const seo = await import(moduleUrl(swap(await read("../lib/seo.ts"), { "./brand": brandUrl, "./taxonomy": taxonomyUrl, "./catalog-model": modelUrl, "./sale-model": saleUrl })));

const pngSize = async (path) => {
  const data = await readFile(new URL(path, import.meta.url));
  assert.equal(data.toString("ascii", 1, 4), "PNG", path);
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
};

test("icons: favicon.ico holds 48 px, a 192 px icon, a 180 px apple-touch-icon, manifest icons and a 512 px logo", async () => {
  const ico = await readFile(new URL("../app/favicon.ico", import.meta.url));
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico.readUInt8(6 + 16 * i));
  assert.deepEqual(sizes, [16, 32, 48]);
  assert.deepEqual(await pngSize("../app/icon1.png"), [192, 192]);
  assert.deepEqual(await pngSize("../app/apple-icon.png"), [180, 180]);
  assert.deepEqual(await pngSize("../public/icons/icon-192.png"), [192, 192]);
  assert.deepEqual(await pngSize("../public/icons/icon-512.png"), [512, 512]);
  assert.deepEqual(await pngSize("../public/icons/maskable-512.png"), [512, 512]);
  assert.deepEqual(await pngSize("../public/brand/logo-512.png"), [512, 512]);
  const manifest = await read("../app/manifest.ts");
  for (const icon of ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png"]) assert.ok(manifest.includes(icon), icon);
  assert.match(manifest, /purpose: "maskable"/);
});

test("robots.txt blocks no icon, manifest or logo, and points to the sitemap", async () => {
  const robots = await read("../app/robots.ts");
  const blocked = [...robots.match(/disallow: \[([^\]]*)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const path of ["/favicon.ico", "/icon.svg", "/icon1.png", "/apple-icon.png", "/manifest.webmanifest", "/icons/icon-192.png", "/brand/logo-512.png", "/products/x", "/products?family=gaming", "/store/x"])
    assert.ok(!blocked.some((prefix) => path.startsWith(prefix)), path);
  assert.match(robots, /allow: "\/"/);
  assert.match(robots, /sitemap: `\$\{SITE_URL\}\/sitemap\.xml`/);
});

test("robots.txt turns away AI training crawlers but never search engines or link previews", async () => {
  const robots = await read("../app/robots.ts");
  const list = [...robots.match(/const AI_TRAINING_CRAWLERS = \[([^\]]*)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const bot of ["GPTBot", "ClaudeBot", "CCBot", "Bytespider", "Amazonbot", "meta-externalagent", "PerplexityBot", "Google-Extended"]) assert.ok(list.includes(bot), bot);
  for (const bot of ["Googlebot", "Bingbot", "facebookexternalhit", "WhatsApp", "ChatGPT-User", "Claude-User", "*"]) assert.ok(!list.some((b) => b.toLowerCase() === bot.toLowerCase()), bot);
  assert.match(robots, /\{ userAgent: AI_TRAINING_CRAWLERS, disallow: "\/" \}/);
});

test("the layout sets no canonical, og:url or icon list for pages to inherit", async () => {
  const layout = await read("../app/layout.tsx");
  assert.doesNotMatch(layout, /alternates:/);
  assert.doesNotMatch(layout, /icons:/);
  assert.doesNotMatch(layout, /url: SITE_URL/);
});

test("every indexable page sets its own canonical", async () => {
  for (const [file, path] of [
    ["../app/page.tsx", "/"], ["../app/stores/page.tsx", "/stores"], ["../app/about/page.tsx", "/about"], ["../app/contact/page.tsx", "/contact"],
    ["../app/help/page.tsx", "/help"], ["../app/konnect/page.tsx", "/konnect"], ["../app/connect/page.tsx", "/connect"],
    ["../app/deals/page.tsx", "/deals"], ["../app/seller/page.tsx", "/seller"], ["../app/seller/terms/page.tsx", "/seller/terms"],
  ])
    assert.match(await read(file), new RegExp(`pageMeta\\(\\{\\s*path: "${path.replace(/\//g, "\\/")}"`), file);
  assert.match(await read("../app/products/page.tsx"), /marketplaceMeta\(params, result\.data\)/);
  assert.match(await read("../app/products/[id]/page.tsx"), /pageMeta\(\{ path: `\/products\/\$\{data\.id\}`, title: productTitle\(data\.product_name\)/);
  assert.match(await read("../app/store/[slug]/page.tsx"), /alternates: \{ canonical: path \}/);
});

test("pageMeta: canonical, share address and titles", () => {
  const meta = seo.pageMeta({ path: "/about", title: "About Munshi", description: "d" });
  assert.equal(meta.alternates.canonical, "/about");
  assert.equal(meta.openGraph.url, "/about");
  assert.equal(meta.openGraph.title, "About Munshi | Munshi Mart");
  assert.deepEqual(seo.pageMeta({ path: "/", title: "Home", description: "d", absolute: true }).title, { absolute: "Home" });
});

const product = (over = {}) => ({
  id: "20000000-0000-4000-8000-000000000001", seller_id: "s1", product_name: "AULA F75 Keyboard", retail_price: 12500, quantity: 3,
  category: "Gaming", description: "A compact\n\n75% keyboard.", image_urls: [], created_at: "2026-12-01",
  sellers: { id: "s1", store_name: "Daddu Charger", store_slug: "daddu-charger" }, ...over,
});

test("product title and description", () => {
  assert.equal(seo.productTitle("  AULA F75\nKeyboard "), "AULA F75 Keyboard price in Pakistan");
  const description = seo.productDescription(product());
  assert.match(description, /^AULA F75 Keyboard: Rs\. 12,500 at Daddu Charger on Munshi Mart\. A compact 75% keyboard\.$/);
  // A live sale's price, not the normal one.
  assert.match(seo.productDescription(product({ sale: { type: "percent", sale_price: 9999, price: 12500 } })), /Rs\. 9,999/);
  assert.match(seo.productDescription(product({ retail_price: null, description: "" })), /^AULA F75 Keyboard at Daddu Charger on Munshi Mart\. /);
  assert.ok(seo.productDescription(product({ description: "word ".repeat(100) })).length <= 160);
});

test("marketplace: categories are indexable pages with their own canonical; searches are not indexed", () => {
  const items = [product(), product({ id: "b", seller_id: "s2", product_name: "Gaming mouse" })];
  const family = seo.marketplaceMeta({ family: "gaming" }, items);
  assert.equal(family.alternates.canonical, "/products?family=gaming");
  assert.match(family.title, /^Gaming prices in Pakistan$/);
  assert.match(family.description, /2 listings from 2 independent stores/);
  assert.equal(seo.marketplaceMeta({ family: "gaming", sort: "price-asc", page: "2" }, items).alternates.canonical, "/products?family=gaming&page=2");
  assert.equal(seo.marketplaceMeta({ family: "gaming", sub: "Not a subcategory" }, items).alternates.canonical, "/products?family=gaming");
  assert.equal(seo.marketplaceMeta({}, items).alternates.canonical, "/products");
  const search = seo.marketplaceMeta({ search: "mouse" }, items);
  assert.deepEqual(search.robots, { index: false, follow: true });
  assert.equal(search.alternates, undefined);
  assert.equal(seo.categoryPath("pc-hardware", "RAM & Storage"), "/products?family=pc-hardware&sub=RAM%20%26%20Storage");
});

test("the sitemap lists stores, products and category pages, escaping & for XML", async () => {
  const sitemap = await read("../app/sitemap.ts");
  assert.match(sitemap, /\.replace\(\/&\/g, "&amp;"\)/);
  assert.match(sitemap, /url\(categoryPath\(family\.slug, sub\)\)/);
  assert.match(sitemap, /url\(sellerHref\(store\.seller\.id, store\.seller\.store_slug\)\)/);
  assert.match(sitemap, /url\(`\/products\/\$\{product\.id\}`\)/);
  for (const path of ["/about", "/help", "/contact", "/konnect", "/connect", "/seller/terms"]) assert.ok(sitemap.includes(`url("${path}")`), path);
});

test("homepage structured data: WebSite names and the Organization's logo and profiles", async () => {
  const data = await read("../app/components/StructuredData.tsx");
  assert.match(data, /alternateName: \["Munshi", "munshipk"\]/);
  assert.match(data, /logo: \{ "@type": "ImageObject", url: `\$\{SITE_URL\}\$\{LOGO_PATH\}`, width: 512, height: 512 \}/);
  assert.match(data, /OFFICIAL_PROFILES: readonly string\[\] = \[\.\.\.SOCIALS\.map\(\(s\) => s\.url\), FOUNDER\.url\]/);
  assert.match(await read("../lib/contact.ts"), /url: "https:\/\/www\.linkedin\.com\/in\/m-osman-abbasi-a3a4a6351\/"/);
  assert.equal(seo.LOGO_PATH, "/brand/logo-512.png");
});

test("Product structured data: price in PKR from the sale-aware price, availability, the store's own link as seller", async () => {
  const data = await read("../app/components/StructuredData.tsx");
  assert.match(data, /const price = cardPrice\(product\.retail_price, product\.sale\)/);
  assert.match(data, /priceCurrency: "PKR"/);
  assert.match(data, /url: `\$\{SITE_URL\}\$\{sellerHref\(product\.sellers\.id, product\.sellers\.store_slug\)\}`/);
  assert.doesNotMatch(data, /"@type": "Brand"/);
  assert.doesNotMatch(data, /contact_number|whatsapp_number/);
});
