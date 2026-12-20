// Seller dashboard: photo rules with real decoding, the
// category list, and the server-only/private structure of the dashboard.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import ts from "typescript";

const load = async (file) => {
  const source = await readFile(new URL(file, import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
};
const rules = await load("../lib/seller/photo-rules.ts");

test("declared type and size are checked before upload", () => {
  assert.equal(rules.fileProblem({ type: "image/jpeg", size: 1000 }), null);
  assert.equal(rules.fileProblem({ type: "image/gif", size: 1000 }), "invalid_photo_type");
  assert.equal(rules.fileProblem({ type: "image/svg+xml", size: 10 }), "invalid_photo_type");
  assert.equal(rules.fileProblem({ type: "image/png", size: 8 * 1024 * 1024 + 1 }), "photo_too_large");
  assert.equal(rules.fileProblem({ type: "image/png", size: 0 }), "photo_too_large");
});

test("after decoding, the real format and pixel count decide, whatever the file claimed", async () => {
  const meta = async (image) => {
    const m = await sharp(image).metadata();
    return rules.photoProblem({ format: m.format, width: m.width, height: m.height, pages: m.pages });
  };
  const solid = (width, height) => sharp({ create: { width, height, channels: 3, background: "#10261F" } });
  assert.equal(await meta(await solid(800, 600).jpeg().toBuffer()), null);
  assert.equal(await meta(await solid(800, 600).png().toBuffer()), null);
  assert.equal(await meta(await solid(800, 600).webp().toBuffer()), null);
  assert.equal(await meta(await solid(5000, 4000).png({ compressionLevel: 9 }).toBuffer()), "photo_too_big_pixels", "20 MP is refused");
  assert.equal(await meta(await solid(200, 200).gif().toBuffer()), "invalid_photo_type");
  assert.equal(await meta(await solid(200, 200).tiff().toBuffer()), "invalid_photo_type");
  await assert.rejects(sharp(Buffer.from("not an image"), { failOn: "error" }).metadata());
});

test("re-encoding produces WebP without the original's metadata", async () => {
  const withExif = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#E9A23B" } })
    .jpeg().withMetadata({ exif: { IFD0: { Copyright: "secret-location" } } }).toBuffer();
  assert.ok((await sharp(withExif).metadata()).exif, "the test photo has metadata");
  const output = await sharp(withExif, { limitInputPixels: rules.PHOTO_LIMITS.pixels, failOn: "error" })
    .rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  const result = await sharp(output).metadata();
  assert.equal(result.format, "webp"); assert.equal(result.exif, undefined);
  assert.ok(!output.includes(Buffer.from("secret-location")));
  // The server code uses exactly these steps.
  const source = await readFile(new URL("../lib/seller/images.ts", import.meta.url), "utf8");
  assert.match(source, /limitInputPixels: PHOTO_LIMITS\.pixels, failOn: "error"/);
  assert.match(source, /\.rotate\(\)[\s\S]*\.webp\(\{ quality: 82 \}\)/);
});

test("dashboard code is server-only where it holds tokens, and pages are signed-in and private", async () => {
  for (const file of ["../lib/seller/api.ts", "../lib/seller/images.ts", "../lib/seller/views.ts"]) {
    assert.match(await readFile(new URL(file, import.meta.url), "utf8"), /^import "server-only";/, file);
  }
  assert.match(await readFile(new URL("../app/seller/dashboard/actions.ts", import.meta.url), "utf8"), /^"use server";/);
  const layout = await readFile(new URL("../app/seller/dashboard/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /if \(!\(await currentAccount\(\)\)\) redirect\("\/seller\/signin"\)/);
  assert.match(layout, /PRIVATE_PAGE/);
  const picker = await readFile(new URL("../app/components/seller/PhotoPicker.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(picker, /ACCOUNTS_SERVICE|access_token|SERVICE_ROLE/);
  assert.match(picker, /uploadToSignedUrl/);
  const views = await readFile(new URL("../lib/seller/views.ts", import.meta.url), "utf8");
  // The product id, and the IP only for the service's daily-rotating hash (never stored).
  assert.match(views, /\{ product_id: productId, \.\.\.\(ip \? \{ ip \} : \{\}\), \.\.\.\(ref \? \{ ref \} : \{\}\) \}/);
  const traffic = await readFile(new URL("../lib/traffic.ts", import.meta.url), "utf8");
  assert.match(traffic, /import "server-only";/);
  assert.doesNotMatch(traffic, /gtag|google-analytics|googletagmanager|plausible|posthog|segment/i, "no third-party analytics script");
  const go = await readFile(new URL("../app/go/[token]/route.ts", import.meta.url), "utf8");
  assert.match(go, /NextResponse\.redirect\(target \|\| new URL\("\/", request\.url\), 302\)/, "never an open redirect");
  assert.match(traffic, /url\.protocol === "https:" \? url\.href : null/);
  const product = await readFile(new URL("../app/products/[id]/page.tsx", import.meta.url), "utf8");
  assert.match(product, /after\(\(\) => countProductView\(viewed, ip, shared \? "share" : null\)\)/);
});

test("unpublished products show their deletion date and a Restore button", async () => {
  const text = await load("../lib/seller/text.ts");
  assert.equal(text.formatDay("2026-12-16"), "16 December 2026");
  assert.equal(text.DASHBOARD_TEXT.products.deletesOn("2026-12-16"), "Will be deleted on 16 December 2026");
  assert.match(text.DASHBOARD_TEXT.products.unpublishedNote("2026-12-16"), /deleted on 16 December 2026 unless you publish it again/);
  const list = await readFile(new URL("../app/seller/dashboard/products/page.tsx", import.meta.url), "utf8");
  assert.match(list, /product\.status === "inactive" && product\.deletes_on \? <p className="deletes-on">\{T\.products\.deletesOn\(product\.deletes_on\)\}/);
  assert.match(list, /<StatusButton productId=\{product\.id\} status="inactive" label=\{T\.products\.restore\} \/>/);
  assert.match(list, /params\.deleted === "kept" \? T\.products\.deletedKept/, "a deleted product with orders is explained");
  const actions = await readFile(new URL("../app/seller/dashboard/actions.ts", import.meta.url), "utf8");
  assert.match(actions, /deleted=\$\{result\.data\.kept_for_orders \? "kept" : "1"\}/);
});
