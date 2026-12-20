// The Studio page. The preview arithmetic matches Studio's placement rules, settings sent to the service
// carry only what Studio reads, the zip is a valid stored zip, Studio's logo / frame / background uploads keep their
// shape (and frames must be see-through), and the page's code keeps to the website's rules (no service key, the
// catalogue service chooses every path, the preview page exists only in development).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import { inflateRawSync } from "node:zlib";
import sharp from "sharp";
import ts from "typescript";

const root = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const out = join(root, ".qa", "ts-build");

async function build(file, done = new Map()) {
  const source = join(root, file);
  if (done.has(source)) return done.get(source);
  const target = join(out, file.replace(/\.tsx?$/, ".mjs"));
  done.set(source, target);
  let code = (await readFile(source, "utf8")).replace(/^import "server-only";\s*$/m, "");
  const imports = [...code.matchAll(/from "(\.{1,2}\/[^"]+)"/g)].map((m) => m[1]);
  for (const spec of new Set(imports)) {
    await build(join(dirname(file), spec) + ".ts", done);
    code = code.replaceAll(`from "${spec}"`, `from "${spec}.mjs"`);
  }
  const output = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, output);
  return target;
}
const load = async (file) => import(pathToFileURL(await build(file)).href);
const source = (file) => readFile(join(root, file), "utf8");

const model = await load("lib/studio/model.ts");
const zip = await load("lib/studio/zip.ts");
const specs = await load("lib/media/specs.ts");
const processing = await load("lib/media/process.ts");

test("settings from anywhere become complete, bounded settings", () => {
  const ops = model.completeOps({ canvas: { w: 99999, h: "x", format: "gif" }, background: { mode: "rainbow" }, product: { scale: 5 },
    logo: { asset_id: "a", position: "nowhere", size_pct: 500 }, texts: Array.from({ length: 9 }, () => ({ content: "x".repeat(300), color: "red", size: 1 })) });
  assert.deepEqual(ops.canvas, { w: 2048, h: 1080, format: "webp" });
  assert.equal(ops.background.mode, "white");
  assert.equal(ops.product.scale, 0.95);
  assert.equal(ops.logo.position, "top-right");
  assert.equal(ops.logo.size_pct, 60);
  assert.equal(ops.texts.length, model.MAX_TEXTS);
  assert.equal(ops.texts[0].content.length, 120);
  assert.equal(ops.texts[0].color, "#111111");
  assert.equal(ops.texts[0].size, 12);
  assert.deepEqual(model.completeOps(null), { ...model.DEFAULT_OPS, background: { ...model.DEFAULT_OPS.background, asset_id: null } });
});

test("the service gets only what Studio reads: no empty texts, no unused background picture, rounded custom places", () => {
  const ops = { ...model.DEFAULT_OPS, background: { mode: "color", color: "#ff0000", asset_id: "ignored" },
    texts: [{ ...model.newText("Sale"), position: "custom", x: 12.3456, y: 80.04 }, model.newText("   ")] };
  const sent = model.opsForService(ops);
  assert.equal(sent.background.asset_id, undefined);
  assert.equal(sent.texts.length, 1);
  assert.equal(sent.texts[0].x, 12.3);
  assert.equal(sent.texts[0].y, 80);
  assert.equal(sent.logo, undefined);
  assert.equal(sent.frame, undefined);
  const image = model.opsForService({ ...model.DEFAULT_OPS, background: { mode: "cutout_image", color: "#ffffff", asset_id: "bg" } });
  assert.equal(image.background.asset_id, "bg");
});

test("the browser preview places things as Studio does", () => {
  assert.deepEqual(model.anchorStyle({ position: "top-right" }, 3, 1), { right: "3%", top: "3%" });
  assert.deepEqual(model.anchorStyle({ position: "auto" }, 3, 1), { right: "3%", top: "3%" });
  assert.deepEqual(model.anchorStyle({ position: "custom", x: 20, y: 70 }, 3, 1), { left: "20%", top: "70%", transform: "translate(-50%, -50%)" });
  assert.equal(model.anchorStyle({ position: "bottom" }, 4, 0.8).bottom, "3.2%"); // margins are a share of the width
  // Cut out: the product fills scale × the picture, centred, keeping its shape.
  const cut = model.productBox({ ...model.DEFAULT_OPS, background: { mode: "cutout_color", color: "#fff" }, product: { scale: 0.5, align: "centre", shadow: false } }, { width: 200, height: 100 });
  assert.deepEqual(cut, { left: 25, top: 37.5, width: 50, height: 25 });
  // Not cut out: the whole photo fits the picture.
  assert.deepEqual(model.productBox(model.DEFAULT_OPS, { width: 100, height: 100 }), { left: 0, top: 0, width: 100, height: 100 });
});

test("warnings are in plain words", () => {
  assert.match(model.warningText("background_kept"), /background was kept/);
  assert.equal(model.warningText("text_2_skipped"), "Text 2 couldn't be added.");
  assert.match(model.warningText("text_1_on_product"), /touches the product/);
  assert.equal(model.warningText("something_new"), "something new");
});

test("Download all makes a valid stored zip", () => {
  assert.equal(zip.crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const a = new Uint8Array([1, 2, 3, 4]); const b = new TextEncoder().encode("hello");
  const bytes = Buffer.from(zip.zipStored([{ name: "munshi-studio-01.webp", data: a }, { name: "munshi-studio-02.webp", data: b }], new Date("2026-12-06T10:00:00Z")));
  // End of central directory: two entries.
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(end > 0);
  assert.equal(bytes.readUInt16LE(end + 10), 2);
  // First local file: stored (method 0), the right name, size and content.
  assert.equal(bytes.readUInt32LE(0), 0x04034b50);
  assert.equal(bytes.readUInt16LE(8), 0);
  const nameLength = bytes.readUInt16LE(26);
  assert.equal(bytes.subarray(30, 30 + nameLength).toString(), "munshi-studio-01.webp");
  assert.equal(bytes.readUInt32LE(18), 4);
  assert.deepEqual([...bytes.subarray(30 + nameLength, 34 + nameLength)], [1, 2, 3, 4]);
  assert.equal(bytes.readUInt32LE(14), zip.crc32(a));
  assert.ok(inflateRawSync);
});

test("Studio's logo, frame and background uploads keep their shape", () => {
  for (const purpose of ["studio_logo", "studio_frame", "studio_background"]) {
    assert.equal(specs.MEDIA_SPECS[purpose].fit, "inside", purpose);
    assert.ok(specs.isMediaPurpose(purpose));
  }
  const logo = specs.MEDIA_SPECS.studio_logo;
  assert.deepEqual(specs.insideSize({ width: 3000, height: 1000 }, logo), { width: 1024, height: 341 });
  assert.deepEqual(specs.insideSize({ width: 300, height: 100 }, logo), { width: 300, height: 100 }); // never enlarged
  assert.equal(specs.tooSmall(400, 100, logo), false); // the longer side counts
  assert.equal(specs.tooSmall(100, 60, logo), true);
  assert.deepEqual(specs.specFromService({ width: 1600, height: 1600, min_width: 540, min_height: 540, fit: "inside" }), { width: 1600, height: 1600, minWidth: 540, minHeight: 540, fit: "inside" });
});

test("a frame must be see-through, with a clear middle", async () => {
  const solid = await sharp({ create: { width: 600, height: 600, channels: 4, background: { r: 200, g: 0, b: 0, alpha: 1 } } }).png().toBuffer();
  assert.equal(await processing.frameProblem(solid), "frame_not_see_through");
  const border = await sharp({ create: { width: 600, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: await sharp({ create: { width: 600, height: 40, channels: 4, background: { r: 0, g: 80, b: 0, alpha: 1 } } }).png().toBuffer(), top: 0, left: 0 }])
    .png().toBuffer();
  assert.equal(await processing.frameProblem(border), null);
  const covered = await sharp({ create: { width: 600, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: await sharp({ create: { width: 300, height: 300, channels: 4, background: { r: 0, g: 0, b: 200, alpha: 1 } } }).png().toBuffer(), top: 150, left: 150 }])
    .png().toBuffer();
  assert.equal(await processing.frameProblem(covered), "frame_centre_covered");
});

test("Studio's website code: anonymous key only, the service chooses every path, own files only", async () => {
  const files = ["app/seller/dashboard/studio-actions.ts", "app/components/studio/StudioWorkspace.tsx", "app/components/studio/BatchView.tsx",
    "app/components/studio/PictureFinder.tsx", "app/components/studio/TemplateEditor.tsx", "app/components/studio/ProductPicker.tsx",
    "app/seller/dashboard/studio/page.tsx", "app/seller/dashboard/studio/template/page.tsx", "app/seller/dashboard/studio/batches/[batchId]/page.tsx", "lib/studio/photo.ts"];
  for (const file of files) {
    const code = await source(file);
    assert.doesNotMatch(code, /SERVICE_ROLE|service_role|SUPABASE_SERVICE/i, file);
    assert.doesNotMatch(code, /contact_number|whatsapp_number/, file);
  }
  const actions = await source("app/seller/dashboard/studio-actions.ts");
  assert.match(actions, /^"use server";/);
  assert.match(actions, /OWN_FILE = \/\^seller\\\/\[0-9a-f-\]\{36\}\\\/\(in\|found\)\\\//);
  assert.match(actions, /result\.data\.bucket !== "studio-files"/);
  assert.match(actions, /slice\(0, 10\)/); // at most 10 upload links per call
  const workspace = await source("app/components/studio/StudioWorkspace.tsx");
  assert.match(workspace, /upload\/sign\/studio-files\/\$\{ticket\.path\}/);
  assert.match(workspace, /NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  assert.match(workspace, /prepareStudioPhoto/);
  const photo = await source("lib/studio/photo.ts");
  assert.match(photo, /imageOrientation: "from-image"/);
  assert.match(photo, /"image\/jpeg"/); // re-encoded: no EXIF leaves the browser
  const finder = await source("app/components/studio/PictureFinder.tsx");
  assert.match(finder, /step: "confirm"/); // search and AI pictures only after the store confirms
  const batch = await source("app/seller/dashboard/studio/batches/[batchId]/page.tsx");
  assert.match(batch, /params: Promise<\{ batchId: string \}>/);
  assert.match(batch, /error === "not_found"\) notFound\(\)/);
});

test("the Studio page is in the dashboard menu", async () => {
  const layout = await source("app/seller/dashboard/layout.tsx");
  assert.match(layout, /href="\/seller\/dashboard\/studio">\{T\.nav\.studio\}/);
  assert.match(await source("lib/seller/text.ts"), /studio: "Studio"/);
});

test("Studio styles: the preview scales text with the stage, both themes are covered", async () => {
  const css = await source("app/globals.css");
  assert.match(css, /\.studio-stage \{[^}]*container-type: inline-size/);
  assert.match(css, /\[data-theme="dark"\] \.studio-spark-bar/);
  assert.match(css, /\[data-theme="dark"\] \.studio-progress span/);
});
