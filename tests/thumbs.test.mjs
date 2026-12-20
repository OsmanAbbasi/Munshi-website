// Small product-card pictures: the small copy's address, the fallback order,
// where the website uses it, and 30-day caching on the website's photo uploads.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import ts from "typescript";

const root = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const read = (file) => readFile(join(root, file), "utf8");
async function load(file) {
  const target = join(root, ".qa", "ts-build", file.replace(/\.ts$/, ".mjs"));
  const output = ts.transpileModule(await read(file), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, output);
  return import(pathToFileURL(target).href);
}
const { thumbUrl, photoChoices } = await load("lib/thumbs.ts");

const BASE = "https://abcd1234.supabase.co/storage/v1/object/public/product-images/";
const SELLER = "0f8fad5b-d9cb-469f-a165-70867728950e";

test("a Munshi product photo's small copy is thumbs/<path>.webp in the same bucket", () => {
  assert.equal(thumbUrl(`${BASE}${SELLER}/photo.jpg`), `${BASE}thumbs/${SELLER}/photo.jpg.webp`);
  assert.equal(thumbUrl(`${BASE}generated/1c2d.jpg`), `${BASE}thumbs/generated/1c2d.jpg.webp`);
  assert.equal(thumbUrl(`${BASE}${SELLER}/studio-1-ab.webp`), `${BASE}thumbs/${SELLER}/studio-1-ab.webp.webp`);
});

test("other addresses have no small copy", () => {
  for (const url of [
    `${BASE}thumbs/${SELLER}/photo.jpg.webp`, // already a copy
    "https://abcd1234.supabase.co/storage/v1/object/public/store-brand/logo.webp", // another bucket
    `${BASE}${SELLER}/photo.jpg?download=1`,
    `http://abcd1234.supabase.co/storage/v1/object/public/product-images/${SELLER}/photo.jpg`,
    "https://cdn.example.com/product-images/a/b.jpg", // another store's picture
    `${BASE}../secret.jpg`,
    "", null, undefined,
  ]) assert.equal(thumbUrl(url), null, String(url));
});

test("the small copy is tried first, then the full photo", () => {
  assert.deepEqual(photoChoices(`${BASE}${SELLER}/a.jpg`), [`${BASE}thumbs/${SELLER}/a.jpg.webp`, `${BASE}${SELLER}/a.jpg`]);
  assert.deepEqual(photoChoices(`${BASE}${SELLER}/a.jpg`, false), [`${BASE}${SELLER}/a.jpg`]);
  assert.deepEqual(photoChoices("https://cdn.example.com/a.jpg"), ["https://cdn.example.com/a.jpg"]);
  assert.deepEqual(photoChoices(null), []);
});

test("cards, lists, the gallery strip and share pictures use the small copy; the product page's main photo does not", async () => {
  assert.match(await read("app/components/ProductCard.tsx"), /<ProductImage src=\{product\.image_urls\[0\]\} alt=\{product\.product_name\} small \/>/);
  assert.match(await read("app/components/ShoppingItemRow.tsx"), /\n\s+small\n\s+\/>/);
  const gallery = await read("app/components/ProductGallery.tsx");
  assert.match(gallery, /<GalleryThumb src=\{src\} \/>/);
  assert.doesNotMatch(gallery.slice(gallery.indexOf('className="gallery-main"'), gallery.indexOf("gallery-count")), /small/);
  const konnect = await read("app/konnect/page.tsx");
  assert.equal((konnect.match(/<ThumbImg className="konnect-thumb" src=\{p\.image_url\} \/>/g) || []).length, 2);
  assert.doesNotMatch(konnect, /<img className="konnect-thumb"/);
  assert.match(await read("app/components/SavedSearch.tsx"), /<ThumbImg className="konnect-thumb" src=\{p\.image\} \/>/);
  for (const file of ["app/products/[id]/opengraph-image.tsx", "app/store/[slug]/opengraph-image.tsx"]) {
    const source = await read(file);
    assert.match(source, /lib\/og-photo/, file);
    assert.doesNotMatch(source, /fetch\(/, file);
  }
  assert.match(await read("lib/og-photo.ts"), /photoChoices\(url\)/);
  // Every picture that tries the small copy falls back to the next address when it fails to load.
  for (const file of ["app/components/ProductImage.tsx", "app/components/ThumbImg.tsx", "app/components/ProductGallery.tsx"]) {
    assert.match(await read(file), /onError=\{\(\) => setFailed\(/, file);
  }
});

test("the website's stored pictures are cached for 30 days", async () => {
  for (const file of ["lib/media/process.ts", "lib/seller/images.ts"]) {
    assert.match(await read(file), /"cache-control": "max-age=2592000"/, file);
  }
});
