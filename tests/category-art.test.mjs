// Category pictures on the website: own pictures only, known families only, the default tint, and
// every card and chip keeps its shape with or without a picture.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const load = async (file) => {
  const source = await readFile(new URL(file, import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
};
const model = await load("../lib/category-art-model.ts");
const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const SUPABASE = "https://abc.supabase.co";
const PIC = `${SUPABASE}/storage/v1/object/public/category-art/category-50000000-0000-4000-8000-000000000001.webp`;

test("only this site's category pictures, only known families, green by default", () => {
  assert.equal(model.categoryPicture(PIC, SUPABASE), PIC);
  assert.equal(model.categoryPicture(PIC.replace("/category-art/", "/promo/"), SUPABASE), null);
  assert.equal(model.categoryPicture(PIC, "https://other.supabase.co"), null);
  const art = model.artFromRows([
    { family_slug: "gaming", image_url: PIC, tint: "dark_gold" },
    { family_slug: "fashion", image_url: "https://evil.example/x.webp", tint: "pink" },
    { family_slug: "retired", image_url: PIC, tint: "green" },
  ], SUPABASE, (slug) => slug !== "retired");
  assert.deepEqual(model.artFor(art, "gaming"), { image: PIC, tint: "dark_gold" });
  assert.deepEqual(model.artFor(art, "fashion"), { image: null, tint: "green" }, "a foreign picture falls back to the icon");
  assert.equal(art.has("retired"), false);
  assert.deepEqual(model.artFor(art, "toys-kids"), { image: null, tint: "green" });
});

test("every card has the same picture area (picture or larger icon); chips keep today's icon without a picture", async () => {
  const page = await read("../app/page.tsx");
  assert.match(page, /<span className=\{`family-art tint-\$\{artFor\(art, family\.slug\)\.tint\}`\}/);
  assert.match(page, /<span className="family-symbol">\{family\.symbol\}<\/span>/);
  assert.match(page, /className="chip-thumb"[^>]*width=\{20\} height=\{20\} loading="lazy"/);
  const css = await read("../app/globals.css");
  assert.match(css, /\.family-art \{[^}]*aspect-ratio: 16 \/ 10;/);
  const reader = await read("../lib/category-art.ts");
  assert.match(reader, /select=family_slug,image_url,tint/);
  assert.match(reader, /process\.env\.NODE_ENV === "development" && mock === "1"/);
  assert.match(await read("../app/admin/category-actions.ts"), /updateTag\(CATEGORY_ART_TAG\)/);
});
