// Store logos and covers on the website (each store's own folder only), the Featured/Verified tier
// order for Meet the stores, Konnect partner logos, and the dashboard and admin wiring.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import ts from "typescript";

const root = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
/** Transpile a TypeScript module and its relative imports into .qa/ts-build. */
async function build(file, done = new Map()) {
  const source = join(root, file);
  if (done.has(source)) return done.get(source);
  const target = join(root, ".qa", "ts-build", file.replace(/\.tsx?$/, ".mjs"));
  done.set(source, target);
  let code = (await readFile(source, "utf8")).replace(/^import "server-only";\s*$/m, "");
  for (const spec of new Set([...code.matchAll(/from "(\.{1,2}\/[^"]+)"/g)].map((m) => m[1]))) {
    await build(join(dirname(file), spec) + ".ts", done);
    code = code.replaceAll(`from "${spec}"`, `from "${spec}.mjs"`);
  }
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  return target;
}
const load = async (file) => import(pathToFileURL(await build(file)).href);
const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const model = await load("lib/catalog-model.ts");
const tier = await load("lib/store-tier.ts");
const konnect = await load("lib/konnect-logo.ts");
const A = "10000000-0000-4000-8000-00000000000a";
const B = "10000000-0000-4000-8000-00000000000b";
const BASE = "https://abc.supabase.co/storage/v1/object/public";
const U = "50000000-0000-4000-8000-000000000001";

test("logos and covers only from the store's own folder", () => {
  assert.equal(model.storePicture(`${BASE}/store-brand/${A}/logo-${U}.webp`, A), `${BASE}/store-brand/${A}/logo-${U}.webp`);
  assert.equal(model.storePicture(`${BASE}/store-brand/${B}/logo-${U}.webp`, A), null);
  assert.equal(model.storePicture(`${BASE}/store-brand/${A}/cover-${U}.webp`, A), null, "a cover is not a logo");
  assert.equal(model.storePicture(`${BASE}/product-images/${A}/web-x.webp`, A), `${BASE}/product-images/${A}/web-x.webp`, "older store pictures still work");
  assert.equal(model.storeCover(`${BASE}/store-brand/${A}/cover-${U}.webp`, A), `${BASE}/store-brand/${A}/cover-${U}.webp`);
  assert.equal(model.storeCover(`${BASE}/store-brand/${B}/cover-${U}.webp`, A), null);
  assert.equal(model.storeCover(`${BASE}/promo/main-${U}.webp`, A), null);
});

test("Meet the stores: Featured and Verified, Featured, Verified, then the rest, each keeping its order", () => {
  const stores = [
    { n: "plain-1" }, { n: "verified", verified_badge: true }, { n: "featured", featured: true }, { n: "plain-2" },
    { n: "both", featured: true, verified_badge: true }, { n: "verified-2", verified_badge: true },
  ];
  assert.deepEqual(tier.byTier(stores, (s) => s).map((s) => s.n), ["both", "featured", "verified", "verified-2", "plain-1", "plain-2"]);
  assert.deepEqual([tier.storeTier({ featured: true, verified_badge: true }), tier.storeTier({}), tier.storeTier({ verified_badge: true })], [1, 4, 3]);
});

test("Konnect partner logos: Munshi's own partner-logo pictures only", () => {
  assert.equal(konnect.partnerLogo(`${BASE}/store-brand/partner_logo-${U}.webp`), `${BASE}/store-brand/partner_logo-${U}.webp`);
  assert.equal(konnect.partnerLogo(`${BASE}/store-brand/${A}/logo-${U}.webp`), null);
  assert.equal(konnect.partnerLogo("https://partner.example/logo.png"), null);
});

test("where logos appear, and the dashboard and admin controls", async () => {
  const home = await read("../app/page.tsx");
  assert.match(home, /byTier\(\[\.\.\.directory\]\.sort\(\(a, b\) => b\.productCount - a\.productCount\), \(s\) => s\.seller\)/);
  assert.match(home, /<StoreLogo name=\{store\.seller\.store_name\} src=\{store\.seller\.avatar_url\} size=\{40\} \/>/);
  assert.match(await read("../app/stores/page.tsx"), /<StoreLogo name=\{store\.seller\.store_name\}/);
  assert.match(await read("../app/products/[id]/page.tsx"), /logoUrl=\{product\.sellers\.avatar_url\}/);
  const profile = await read("../app/components/seller/ProfileForm.tsx");
  assert.match(profile, /purpose="store_logo" name="avatar_url"/);
  assert.match(profile, /purpose="store_cover" name="cover_url"/);
  assert.match(await read("../app/seller/dashboard/page.tsx"), /data\.notices\?\.map/);
  assert.match(await read("../app/admin/sellers/[id]/page.tsx"), /<BrandPanel sellerId=\{seller\.id\}/);
  assert.match(await read("../app/components/admin/BrandPanel.tsx"), /name="note"[^>]*placeholder="Internal note \(admins only\)"/);
  assert.match(await read("../app/admin/integrations/page.tsx"), /purpose="partner_logo" name="logo_url"[\s\S]*Only for real partners who have agreed/);
});
