// Sale colour contrast, sale and countdown words, store initials, picture sizes and crops, and the
// server step of a picture upload with real decoding (a renamed text file, a too-small picture, the exact size).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import sharp from "sharp";
import ts from "typescript";

const root = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const out = join(root, ".qa", "ts-build");

/** Transpile a TypeScript module and its relative imports into .qa/ts-build (without "server-only"). */
async function build(file, done = new Map()) {
  const source = join(root, file);
  if (done.has(source)) return done.get(source);
  const target = join(out, file.replace(/\.tsx?$/, ".mjs"));
  done.set(source, target);
  let code = await readFile(source, "utf8");
  code = code.replace(/^import "server-only";\s*$/m, "");
  const imports = [...code.matchAll(/from "(\.{1,2}\/[^"]+)"/g)].map((m) => m[1]);
  for (const spec of new Set(imports)) {
    const dep = join(dirname(file), spec) + ".ts";
    await build(dep, done);
    code = code.replaceAll(`from "${spec}"`, `from "${spec}.mjs"`);
  }
  const output = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, output);
  return target;
}
const load = async (file) => import(pathToFileURL(await build(file)).href);

const specs = await load("lib/media/specs.ts");
const sale = await load("lib/sale-text.ts");
const processing = await load("lib/media/process.ts");

const luminance = (hex) => {
  const [r, g, b] = hex.replace("#", "").match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test("the sale colour is readable in both themes (tag and countdown text at least 4.5:1)", async () => {
  const css = await readFile(join(root, "app/globals.css"), "utf8");
  const light = css.slice(css.indexOf(":root {"), css.indexOf("[data-theme=\"dark\"] {"));
  const dark = css.slice(css.indexOf("[data-theme=\"dark\"] {"));
  const token = (block, name) => new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block)?.[1];
  for (const [theme, block, bg] of [["light", light, token(light, "bg")], ["dark", dark, token(dark, "bg")]]) {
    const [saleColour, soft, on] = ["sale", "sale-soft", "on-sale"].map((name) => token(block, name));
    assert.ok(saleColour && soft && on && bg, `${theme}: tokens present`);
    assert.ok(contrast(on, saleColour) >= 4.5, `${theme}: tag text ${contrast(on, saleColour).toFixed(2)}`);
    assert.ok(contrast(saleColour, soft) >= 4.5, `${theme}: countdown text ${contrast(saleColour, soft).toFixed(2)}`);
    assert.ok(contrast(saleColour, bg) >= 3, `${theme}: Deals chip outline against the page`);
  }
  // Used only for sale pieces: tags, countdowns, the "Sale on" pill and the Deals chip.
  const uses = [...css.matchAll(/var\(--(?:sale|sale-soft|on-sale)\)/g)].length;
  const saleRules = css.match(/\.(?:sale-(?:tag|countdown|on-pill)|deals-chip)[^{]*\{[^}]*\}/g).join("");
  assert.equal(uses, [...saleRules.matchAll(/var\(--(?:sale|sale-soft|on-sale)\)/g)].length, "no other rule uses the sale colour");
});

test("sale tags", () => {
  assert.equal(sale.saleTagText({ kind: "percent", percentOff: 20 }), "20% off");
  assert.equal(sale.saleTagText({ kind: "percent", percentOff: 19.9 }), "19% off", "rounded down");
  assert.equal(sale.saleTagText({ kind: "amount", amountOff: 500, percentOff: 14 }), "Rs. 500 off");
  assert.equal(sale.saleTagText({ kind: "fixed_price", percentOff: 25 }), "25% off");
  assert.equal(sale.saleTagText({ kind: "fixed_price", percentOff: null }), "Sale", "no \"was\" price: no % tag");
  assert.equal(sale.saleTagText({ kind: "amount", amountOff: 500, percentOff: null }), "Sale");
  assert.equal(sale.saleTagText({ kind: "bulk", bulkMinQty: 3, bulkPercent: 10 }), "Buy 3+, save 10%");
  assert.equal(sale.saleTagText({ kind: "bulk", bulkMinQty: 1, bulkPercent: 10 }), "Sale");
});

test("sale countdowns: \"Ends in\" under 48 hours, otherwise the date in Pakistan time", () => {
  const now = Date.parse("2026-12-04T10:00:00Z");
  const at = (hours) => new Date(now + hours * 3_600_000).toISOString();
  assert.equal(sale.countdownText(at(30), now), "Ends in 1d 6h");
  assert.equal(sale.countdownText(at(47.99), now), "Ends in 1d 23h");
  assert.equal(sale.countdownText(at(5.5), now), "Ends in 5h 30m");
  assert.equal(sale.countdownText(at(0.25), now), "Ends in 15m");
  assert.equal(sale.countdownText(at(-1), now), "Ended");
  assert.equal(sale.countdownText("2026-12-18T18:59:00Z", now), "Ends 18 Dec");
  assert.equal(sale.countdownText("2026-12-18T19:30:00Z", now), "Ends 19 Dec", "after midnight in Pakistan");
  assert.equal(sale.endsSoon(at(47), now), true);
  assert.equal(sale.endsSoon(at(48), now), false);
});

test("store initials: up to 2, letters or digits only", () => {
  assert.equal(sale.monogramInitials("Daddu Charger"), "DC");
  assert.equal(sale.monogramInitials("allrc"), "A");
  assert.equal(sale.monogramInitials("the thrifty store co"), "TT");
  assert.equal(sale.monogramInitials("  @smart-hobby "), "SH");
  assert.equal(sale.monogramInitials("🙂"), "");
  assert.equal(sale.monogramInitials(null), "");
});

test("picture sizes, the centred crop and the service's spec", () => {
  assert.deepEqual(specs.MEDIA_SPECS.promo_main, { width: 1600, height: 800, minWidth: 1200, minHeight: 600 });
  assert.deepEqual(specs.coverCrop({ width: 3000, height: 3000 }, { width: 1600, height: 800 }), { x: 0, y: 750, width: 3000, height: 1500 });
  assert.deepEqual(specs.coverCrop({ width: 1600, height: 1600 }, { width: 512, height: 512 }), { x: 0, y: 0, width: 1600, height: 1600 });
  assert.deepEqual(specs.coverCrop({ width: 2000, height: 400 }, { width: 1600, height: 400 }), { x: 200, y: 0, width: 1600, height: 400 }, "centred");
  assert.equal(specs.tooSmall(1199, 800, specs.MEDIA_SPECS.promo_main), true);
  assert.equal(specs.tooSmall(1200, 600, specs.MEDIA_SPECS.promo_main), false);
  assert.deepEqual(specs.specFromService({ width: 512, height: 512, min_width: 256, min_height: 256, max_bytes: 1 }), { width: 512, height: 512, minWidth: 256, minHeight: 256 });
  assert.equal(specs.specFromService({ width: 512, height: 512, min_width: 600, min_height: 256 }), null);
  assert.equal(specs.specFromService({ width: 99999, height: 1, min_width: 1, min_height: 1 }), null);
  assert.equal(specs.isMediaPurpose("store_logo"), true);
  assert.equal(specs.isMediaPurpose("toString"), false);
});

/** Run the server step against a fake staging file and a fake one-time upload link. */
async function serverStep(bytes, spec) {
  const realFetch = globalThis.fetch;
  let stored = null;
  globalThis.fetch = async (url, init = {}) => {
    if (url === "https://staging.test/file") return new Response(bytes, { status: 200, headers: { "content-length": String(bytes.length) } });
    if (url === "https://final.test/upload" && init.method === "PUT") { stored = { type: init.headers["Content-Type"], body: Buffer.from(init.body) }; return new Response("{}", { status: 200 }); }
    throw new Error(`unexpected ${url}`);
  };
  try {
    await processing.processMedia("https://staging.test/file", "https://final.test/upload", spec);
    return { stored };
  } catch (error) {
    return { error: error.message, stored };
  } finally {
    globalThis.fetch = realFetch;
  }
}

test("the server re-encodes to the exact target size as WebP, refusing renamed files and small pictures", async () => {
  const spec = specs.MEDIA_SPECS.promo_main;
  const photo = await sharp({ create: { width: 2000, height: 1400, channels: 3, background: "#205540" } }).jpeg().toBuffer();
  const ok = await serverStep(photo, spec);
  assert.equal(ok.error, undefined);
  assert.equal(ok.stored.type, "image/webp");
  const meta = await sharp(ok.stored.body).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ["webp", 1600, 800]);

  const renamed = new TextEncoder().encode("this is a text file renamed to picture.webp");
  assert.deepEqual(await serverStep(renamed, spec), { error: "photo_unreadable", stored: null });

  const small = await sharp({ create: { width: 1000, height: 500, channels: 3, background: "#123e31" } }).png().toBuffer();
  assert.deepEqual(await serverStep(small, spec), { error: "photo_too_small", stored: null });

  const big = Buffer.alloc(specs.MEDIA_MAX_BYTES + 10, 1);
  assert.deepEqual(await serverStep(big, spec), { error: "photo_too_large", stored: null });

  // A phone photo stored sideways (EXIF orientation 6) is judged after turning it upright.
  const sideways = await sharp({ create: { width: 1300, height: 2000, channels: 3, background: "#f2d34f" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const turned = await serverStep(sideways, spec);
  assert.equal(turned.error, undefined, "2000 × 1300 once upright is large enough");
});
