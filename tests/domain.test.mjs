// Canonical, Open Graph, sitemap, robots and share links all come from SITE_URL.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const read = (path) => readFile(join(root, path), "utf8");

test("the site address falls back to the custom domain", async () => {
  const brand = await read("lib/brand.ts");
  assert.match(brand, /process\.env\.NEXT_PUBLIC_SITE_URL \|\|/);
  assert.match(brand, /\|\| "https:\/\/munshipk\.com"\)/);
});
