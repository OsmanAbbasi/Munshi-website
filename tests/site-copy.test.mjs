// Site copy: homepage wording, logo, slogans, and no
// direct seller contact anywhere on the site.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const flat = (text) => text.replace(/\s+/g, " ");

async function sources(dir) {
  const out = [];
  for (const entry of await readdir(new URL(dir, import.meta.url), { withFileTypes: true })) {
    const path = `${dir}${entry.name}`;
    if (entry.isDirectory()) out.push(...await sources(`${path}/`));
    else if (/\.(tsx?)$/.test(entry.name)) out.push(path);
  }
  return out;
}

test("the homepage hero has the exact copy", async () => {
  const page = flat(await read("../app/page.tsx"));
  assert.match(page, /PAKISTAN&rsquo;S WHATSAPP-NATIVE MARKETPLACE/);
  assert.match(page, /Bas poochho\. <br \/> <em>Munshi dhoond dega\.<\/em>/, "two-tone H1");
  assert.match(page, /<p className="hero-translation">Just ask\. Munshi will find it\.<\/p>/);
  assert.match(page, /Type it, say it in a voice note, or send a photo\. Munshi finds it from Pakistani sellers, here or on WhatsApp, in your own language\. Orders and questions go through Munshi, so every order is tracked\./);
  assert.match(page, /Start browsing/);
  assert.match(page, /Ask Munshi on WhatsApp/);
  assert.match(page, /const ASK_MUNSHI_URL = `https:\/\/wa\.me\/\$\{WHATSAPP_NUMBER\}/, "Munshi's own number");
  assert.match(page, /Sell on Munshi Mart: list your products free/);
  // The category row comes directly after the hero.
  assert.ok(page.indexOf('className="category-row"') > page.indexOf('className="hero"'));
  assert.ok(page.indexOf('className="category-row"') < page.indexOf('className="promise-strip"'));
});

test("the logo is the M monogram with the new tagline; old slogans appear only in the restored hero artwork", async () => {
  const nav = await read("../app/components/Navbar.tsx");
  assert.match(nav, /<MunshiLogo/); assert.match(nav, /HAR DUKAAN KA DIGITAL MUNSHI/);
  assert.match(await read("../app/components/Footer.tsx"), /<MunshiLogo/);
  assert.match(await read("../lib/brand.ts"), /TAGLINE = "Har dukaan ka digital munshi"/);
  const seller = flat(await read("../app/seller/page.tsx"));
  assert.match(seller, /A shop that runs <br \/> on a voice note\. <br \/> <em>Yours, in minutes\.<\/em>/);
  // The hero artwork has its own
  // texts, so those four may appear in HeroArt.tsx only. The other old slogans stay removed everywhere.
  const files = [...await sources("../app/"), ...await sources("../lib/")];
  const all = (await Promise.all(files.map(read))).join("\n");
  const outsideHero = (await Promise.all(files.filter((f) => !f.endsWith("HeroArt.tsx")).map(read))).join("\n");
  for (const old of [/GOOD FINDS\. LOCAL STORES/i, /Good finds\. Local stores/, /Rooted in Pakistan/, /Small shops\. A world/, /LOCAL FINDS CLUB/, /Made for the way Pakistan shops/]) {
    assert.doesNotMatch(all, old, String(old));
  }
  for (const heroOnly of [/EVERYDAY FINDS CLUB/, /A LITTLE LOCAL GOES/, /Lovely discoveries/, /A good find/]) assert.doesNotMatch(outsideHero, heroOnly, String(heroOnly));
  assert.doesNotMatch(flat(await read("../app/page.tsx")), /A shop that runs on a voice note/, "moved to the Sell with us page");
});

test("nothing on the site offers direct contact with a seller", async () => {
  const files = [...await sources("../app/"), ...await sources("../lib/")].filter((f) => !f.includes("fixtures"));
  for (const file of files) {
    const text = await read(file);
    for (const phrase of [/chat with seller/i, /message (?:the )?sellers?/i, /message the shopkeeper/i, /(?<!paying this )seller directly/i /* the direct-payment notice is about payment, not contact */, /sellers directly/i, /reach you on the number/i, /public_whatsapp_number/, /contact_number/]) {
      assert.doesNotMatch(text, phrase, `${file}: ${phrase}`);
    }
  }
  const ask = await read("../app/components/AskMunshi.tsx");
  assert.match(ask, /wa\.me\/\$\{WHATSAPP_NUMBER\}/);
  // The cart places recorded orders; nothing opens WhatsApp with a store.
  assert.match(await read("../app/components/SavedListPage.tsx"), /href="\/checkout"/);
  assert.doesNotMatch(await read("../app/components/CheckoutForm.tsx"), /wa\.me/);
});

test("the hero bag: glass, glow and depth, one badge, the Munshi monogram on the bag", async () => {
  assert.match(await read("../app/page.tsx"), /<HeroArt \/>/);
  assert.match(await read("../app/page.tsx"), /<HeroBackdrop \/>/);
  const art = flat(await read("../app/components/HeroArt.tsx"));
  assert.match(art, /className="hero-art" aria-hidden="true"/, "decorative only");
  assert.match(art, /<text x="140" y="262" textAnchor="middle" className="bag-word">munshi<\/text>/);
  assert.match(art, /<g className="bag-emblem" transform="translate\(140 182\) skewY\(1\.5\) skewX\(-1\.4\) scale\(1\.12\)"> <circle r="34" fill="#10261F" \/>/, "a flat printed emblem, skewed like the front face");
  assert.match(art, /<polygon fill="#E9B949"/, "a flat gold M");
  assert.doesNotMatch(art, /m-coin|<image/, "no photographic coin on the bag");
  assert.match(art, /A good find <br \/> <strong>starts here\. ↗<\/strong>/, "the one glass badge");
  assert.doesNotMatch(art, /Lovely discoveries|Lively discoveries|EVERYDAY FINDS CLUB/, "the card and the caption line are gone");
  assert.match(art, /width=\{300\} height=\{380\}/, "a supplied image keeps a fixed size (no layout shift)");
  const css = await read("../app/globals.css");
  assert.match(css, /\.art-bag-float \{ width: 300px; height: 380px;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \*, \*::before, \*::after \{ animation: none !important;/, "all motion off for reduced motion");
  assert.match(css, /\.hero h1 em \{ white-space: nowrap;/, "line two stays whole on desktop");
});

test("the menu is plain text and the search placeholder invites a request", async () => {
  const css = await read("../app/globals.css");
  assert.match(css, /\.nav-inner nav a, \.mobile-nav nav a \{ background: transparent;/);
  assert.match(css, /\.nav-inner nav a\[aria-current\]::after \{[^}]*height: 3px/, "underline on the active item");
  assert.match(await read("../app/components/SearchBar.tsx"), /placeholder='Kya chahiye\? Try "gaming mouse" or "100A ESC"'/);
});

test("a store shows its own logo, or its initials; its cover behind the header when it has one", async () => {
  const store = await read("../app/store/[slug]/page.tsx");
  assert.match(store, /<StoreLogo name=\{seller\.store_name\} src=\{seller\.avatar_url\} size=\{88\} \/>/);
  assert.match(store, /seller\.cover_url \? <img className="store-cover"/);
  assert.match(await read("../app/components/StoreLogo.tsx"), /if \(!src\) return <StoreMonogram/);
  assert.match(await read("../app/icon.svg"), /<svg[\s\S]*#E9A23B/);
});

test("homepage gold restyle: no store count, gold header logo, dark showcase below the hero", async () => {
  const page = await read("../app/page.tsx");
  assert.match(flat(page), /<Icon name="store" size=\{16\} \/> Local Pakistani sellers · Ask in Urdu, English, Punjabi, Sindhi or Pashto/);
  assert.doesNotMatch(page, /heroCounts|storeTotal|\$\{[^}]*\} independent/, "no store count in the proof line");
  assert.doesNotMatch(await read("../lib/hero-data.ts"), /getHeroCounts|hero-counts/, "the count query is gone");
  const order = ['className="hero"', 'className="home-showcase"', 'className="konnect-strip"', 'className="category-row"', "latest-section", 'className="promise-strip"'].map((s) => page.indexOf(s));
  assert.deepEqual([...order].sort((a, b) => a - b), order, "categories and the latest products right below the hero");
  assert.match(await read("../app/components/Navbar.tsx"), /<MunshiLogo size=\{46\} className="brand-logo" gold \/>/);
  const logo = await read("../app/components/MunshiLogo.tsx");
  assert.match(logo, /const ink = gold \? `url\(#\$\{GOLD_ID\}\)` : LOGO_COLORS\.ink;/, "the drawn logo, not the photographic coin");
  assert.doesNotMatch(logo, /m-coin/);
  const css = await read("../app/globals.css");
  assert.match(css, /\.home-showcase \.product-card \{ background: rgba\(8, 34, 26, 0\.8\); border: 1px solid rgba\(243, 210, 122, 0\.28\);/);
  assert.match(css, /\.art-badge \{ background: rgba\(8, 34, 26, 0\.78\); border: 1px solid rgba\(243, 210, 122, 0\.45\);/);
});

test("languages: every list names Urdu, English, Punjabi, Sindhi and Pashto", async () => {
  const files = ["../app/page.tsx", "../app/seller/page.tsx", "../lib/site-text.ts"];
  const text = (await Promise.all(files.map(read))).join("\n");
  assert.doesNotMatch(text, /Roman Urdu/, "no shorter or different list");
  const lists = text.match(/Urdu, English, Punjabi, Sindhi (?:or|and) Pashto/g) || [];
  assert.equal(lists.length, 6, "proof line, promise strip, seller callout, seller page (twice) and About");
});
