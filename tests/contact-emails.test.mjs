// Munshi's emails and social pages. Support, inquiry and complaints are public, each with
// what it is for; seller support is for stores and Munshi Connect clients only: the seller dashboard and the reply to a
// sent Connect request, never a public page, structured data or a browser bundle. Instagram and Facebook are linked
// in the footer and the contact section, and are the homepage Organization's sameAs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import ts from "typescript";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const moduleUrl = (source) => `data:text/javascript;base64,${Buffer.from(compile(source)).toString("base64")}`;
const brandUrl = moduleUrl(await read("../lib/brand.ts"));
const contact = await import(moduleUrl((await read("../lib/contact.ts")).replace('"./brand"', JSON.stringify(brandUrl))));

async function sources(dir) {
  const found = [];
  for (const entry of await readdir(new URL(dir, import.meta.url), { withFileTypes: true })) {
    const path = `${dir}${entry.name}`;
    if (entry.isDirectory()) found.push(...(await sources(`${path}/`)));
    else if (/\.(ts|tsx|mjs|js|css)$/.test(entry.name)) found.push(path);
  }
  return found;
}

test("the public emails, each with what it is for", () => {
  assert.deepEqual(contact.emailOrder().map((e) => e.address), ["support@munshipk.com", "inquiry@munshipk.com", "complaints@munshipk.com"]);
  assert.deepEqual(contact.emailOrder(true).map((e) => e.address), ["inquiry@munshipk.com", "support@munshipk.com", "complaints@munshipk.com"], "inquiries first on /connect");
  for (const e of contact.emailOrder()) {
    assert.equal(e.url, `mailto:${e.address}`);
    assert.ok(e.note.length > 20, `${e.address} says what it is for`);
  }
  assert.ok(!Object.values(contact.EMAILS).some((e) => e.address.startsWith("sellersupport")), "seller support is not a public email");
});

test("the seller terms use the public support address", async () => {
  assert.match(await read("../lib/accounts/terms.ts"), /SUPPORT_EMAIL = "support@munshipk\.com"/);
  assert.equal(contact.EMAILS.support.address, "support@munshipk.com");
});

test("no page or library still shows the old Gmail addresses", async () => {
  for (const file of [...(await sources("../app/")), ...(await sources("../lib/"))])
    assert.doesNotMatch(await read(file), /support\.at\.munshi|munshi\.at\.support|@gmail\.com/, file);
});

test("seller support appears only in the dashboard and the Connect reply, from a server-only module", async () => {
  const supportModule = await read("../lib/seller-support.ts");
  assert.match(supportModule, /^import "server-only";$/m);
  assert.match(supportModule, /address: "sellersupport@munshipk\.com"/);
  const allowed = new Set(["../lib/seller-support.ts", "../app/seller/dashboard/page.tsx", "../app/connect/actions.ts"]);
  for (const file of [...(await sources("../app/")), ...(await sources("../lib/"))]) {
    const source = await read(file);
    if (/sellersupport@/.test(source)) assert.equal(file, "../lib/seller-support.ts", `${file} names the seller support address`);
    if (/from "[^"]*seller-support"/.test(source)) assert.ok(allowed.has(file), `${file} imports seller support`);
  }
  // The Connect form (a browser component) only shows what the server sent back after a successful request.
  const form = await read("../app/components/ConnectForm.tsx");
  assert.doesNotMatch(form, /seller-support/);
  assert.match(form, /state\.sellerSupport \?/);
  assert.match(await read("../app/connect/actions.ts"), /\{ sent: true, sellerSupport: SELLER_SUPPORT\.address \}/);
  assert.match(await read("../app/seller/dashboard/page.tsx"), /<a href=\{SELLER_SUPPORT\.url\}>\{SELLER_SUPPORT\.address\}<\/a>/);
});

test("Instagram and Facebook: footer, contact section and the Organization's sameAs", async () => {
  assert.deepEqual(contact.SOCIALS.map((s) => s.url), ["https://www.instagram.com/munshipk/", "https://www.facebook.com/profile.php?id=61597088710480"]);
  const links = await read("../app/components/SocialLinks.tsx");
  assert.match(links, /target="_blank" rel="noopener noreferrer"/);
  assert.match(links, /aria-label=\{labelled \? undefined : `Munshi on \$\{s\.name\} \(opens in a new tab\)`\}/);
  assert.match(await read("../app/components/Footer.tsx"), /<SocialLinks className="footer-social" \/>/);
  const section = await read("../app/components/ContactSection.tsx");
  assert.match(section, /<SocialLinks labelled \/>/);
  assert.match(section, /emailOrder\(managementFirst\)/);
  assert.doesNotMatch(section, /seller-support|SELLER_SUPPORT/);
  const data = await read("../app/components/StructuredData.tsx");
  assert.match(data, /\[\.\.\.SOCIALS\.map\(\(s\) => s\.url\), FOUNDER\.url\]/);
  assert.match(data, /email: EMAILS\.support\.address/);
  assert.match(data, /contactType: "complaints", email: EMAILS\.complaints\.address/);
});
