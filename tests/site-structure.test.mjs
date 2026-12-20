// Site structure, Munshi Konnect and the Munshi Connect page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import ts from "typescript";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const load = async (file, replacements = []) => {
  let source = await read(file);
  for (const [from, to] of replacements) source = source.replace(from, to);
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
};
async function sources(dir) {
  const out = [];
  for (const entry of await readdir(new URL(dir, import.meta.url), { withFileTypes: true })) {
    const path = `${dir}${entry.name}`;
    if (entry.isDirectory()) out.push(...await sources(`${path}/`));
    else if (/\.(tsx?)$/.test(entry.name)) out.push(path);
  }
  return out;
}
const text = await load("../lib/site-text.ts");
const contact = await load("../lib/contact.ts", [['import { WHATSAPP_NUMBER } from "./brand";', 'const WHATSAPP_NUMBER = "923460392313";']]);

test("the menu shows Mart, Konnect, Connect and About; Konnect and Connect always carry their description", async () => {
  const nav = await read("../app/components/Navbar.tsx");
  for (const name of ["mart", "konnect", "connect"]) assert.match(nav, new RegExp(`\\{NAMES\\.${name}\\.short\\}\\s*<small>\\{NAMES\\.${name}\\.description\\}</small>`));
  assert.match(nav, />\s*About\s*</);
  assert.doesNotMatch(nav, /Become a seller/, "Sell on Munshi Mart stays in the hero link and the footer");
  assert.equal(text.NAMES.konnect.description, "Search every store in one place");
  assert.equal(text.NAMES.connect.description, "Munshi for your own website");
  for (const page of ["../app/konnect/page.tsx", "../app/connect/page.tsx"]) {
    const source = await read(page);
    assert.match(source, /<p className="powered-by">\{POWERED_BY\}<\/p>/, page);
    assert.match(source, /<small className="name-description">\{NAMES\.(konnect|connect)\.description\}<\/small>/, page);
  }
  const footer = await read("../app/components/Footer.tsx");
  for (const link of ['href="/konnect"', 'href="/connect"', 'href="/about"', 'href="/help"', 'href="/contact"', 'href="/seller/terms"', 'href="/seller"']) assert.ok(footer.includes(link), link);
  assert.match(footer, /\{POWERED_BY\}/);
  const home = await read("../app/page.tsx");
  assert.ok(home.indexOf('className="konnect-strip"') > home.indexOf('className="hero"') && home.indexOf('className="konnect-strip"') < home.indexOf('className="category-row"'), "Konnect search right below the hero");
  assert.match(home, /Have your own website\? \{NAMES\.connect\.name\} brings Munshi to it/);
});

test("public pages show only Munshi's two numbers, from one config file, and never a seller's", async () => {
  assert.equal(contact.CONTACT.support.url, "https://wa.me/923460392313");
  assert.equal(contact.CONTACT.management.url, "https://wa.me/923199282619");
  assert.deepEqual(contact.contactOrder(true).map((c) => c.label), ["Management", "Support"], "management first on /connect");
  assert.deepEqual(contact.contactOrder().map((c) => c.label), ["Support", "Management"]);
  assert.match(await read("../app/connect/page.tsx"), /<ContactSection managementFirst \/>/);
  const files = [...await sources("../app/"), ...await sources("../lib/")].filter((f) => !f.includes("fixtures"));
  for (const file of files) {
    const source = await read(file);
    const numbers = (source.match(/(?:\+92|92|0)3\d{2}[\s-]?\d{7}/g) || []).map((n) => n.replace(/\D/g, "").replace(/^0/, "92"));
    for (const n of numbers) assert.ok(["923460392313", "923199282619", "923001234567"].includes(n) || /accounts\/(text|flow)|SellerSignInForm|VerifyFlow/.test(file), `${file}: ${n}`);
    if (!file.endsWith("lib/contact.ts") && !file.endsWith("lib/brand.ts")) assert.doesNotMatch(source, /923199282619|319 9282619/, `${file} hard-codes the business number`);
  }
});

test("the Connect page: banners, three tiers with features only, fair use, rollout labels, setup, FAQ, no technical names", async () => {
  const c = text.CONNECT_TEXT;
  assert.deepEqual(c.banners, ["Start with a free 1-month pilot. Then choose Standard or Premium.", "Founding partners: 50% off for the first 6 months. Limited to the first 10 stores."]);
  assert.deepEqual(c.tiers.map((t) => [t.name, t.price]), [["Pilot", "Free for 1 month"], ["Munshi Standard", "Rs 3,000 / month"], ["Munshi Premium", "Rs 8,000 / month"]]);
  for (const tier of c.tiers) for (const f of tier.features) assert.doesNotMatch(f.text, /\b\d+\s*(messages|products|searches|orders|per day|a day|\/day)\b/i, "never show numbers for limits");
  assert.equal(c.fairUse, "Fair use applies.");
  assert.equal(c.messageCharges, "On your store's own WhatsApp number, WhatsApp's message charges, if any, are billed separately.");
  assert.ok(c.tiers.flatMap((t) => t.features).filter((f) => f.website).length >= 3, "website-writing features carry the rollout label");
  assert.equal(c.rollout, "Rolling out early 2027. Pilots open now");
  assert.deepEqual(c.steps, ["Contact us", "Choose your pilot features", "We connect your store", "A 1-month pilot", "Choose a plan"]);
  for (const q of ["Do I need to change my website?", "Can I keep my WhatsApp number?", "Who sees my store's data?", "What happens after the pilot?", "Can I cancel?"]) assert.ok(c.faq.some((f) => f.q === q), q);
  const page = await read("../app/connect/page.tsx");
  assert.match(page, /\{f\.website \? <span className="rollout-label">\{T\.rollout\}<\/span> : null\}/);
  assert.equal((page.match(/href="#join">\{T\.talk\}/g) || []).length, 1, "every card's Talk to us goes to the form");
  const publicText = [JSON.stringify(text), page, await read("../app/konnect/page.tsx"), await read("../app/about/page.tsx"), await read("../app/components/ConnectForm.tsx")].join("\n");
  assert.doesNotMatch(publicText, /baileys|cloud api|api[ _-]?key|webhook|supabase|wrangler/i, "no technical names on public pages");
  const form = await read("../app/components/ConnectForm.tsx");
  assert.doesNotMatch(form, /type="password"|name="(api_key|password|consumer_key|secret)"/, "the form never asks for passwords or keys");
  assert.match(await read("../app/connect/actions.ts"), /access_token: account\.accessToken/, "the verified number comes from the account");
});

test("Konnect hub: built from real data, two rings, +N, cached, decorative", async () => {
  const orbit = await read("../app/components/KonnectOrbit.tsx");
  assert.ok(orbit.includes('className={`konnect-orbit orbit-${mode}`} aria-hidden="true"'), "decorative");
  assert.match(orbit, /const \{ mode, nodes, more \} = arrange\(all\);/, "rings from lib/konnect-layout.ts (tested below)");
  assert.match(orbit, /const \{ nodes: compact, more: compactMore \} = arrangeCompact\(all\);/, "phones: one ring of up to 8");
  assert.doesNotMatch(orbit, /PREVIEWS|Rs 6,500|Gaming mouse/, "no invented products or prices");
  assert.match(orbit, /tabIndex=\{-1\}/, "chips inside the decorative graphic are not focusable");
  const page = await read("../app/konnect/page.tsx");
  assert.match(page, /konnectHub\(\)/);
  assert.match(page, /const stores = fixture \? demo : storeList\?\.stores \|\| \[\];/, "demo stores only in local demo mode");
  assert.match(page, /\{p\.image_url \? \(/, "a partner photo only when the service sends one (the store allowed images)");
  assert.match(page, /className="konnect-thumb store-tile"/, "otherwise a store tile");
  const data = await read("../lib/hero-data.ts");
  assert.match(data, /\["konnect-hub-v1"\],\s+\{ revalidate: 300 \}/, "refreshed every 5 minutes, not per request");
  const css = await read("../app/globals.css");
  assert.match(css, /@media \(max-width: 640px\) \{\s*\.konnect-orbit, \.konnect-orbit\.orbit-wide \{[^}]*\}\s*\.konnect-orbit \.full-only \{ display: none; \}/, "phones: the compact ring only, no product chips");
});

test("Konnect rings: one ring up to 10, even split above, +N above 20, nothing overlaps", async () => {
  const L = await load("../lib/konnect-layout.ts");
  const stores = (n) => Array.from({ length: n }, (_, i) => ({ key: `s${i}` }));
  for (let n = 1; n <= 30; n++) {
    const { mode, nodes, more } = L.arrange(stores(n));
    assert.equal(mode, n <= 10 ? "single" : "wide", `${n} nodes`);
    assert.equal(more, Math.max(0, n - 20));
    if (mode === "wide") {
      const inner = nodes.filter((x) => x.ring === 1).length, outer = nodes.filter((x) => x.ring === 2).length;
      assert.ok(Math.abs(inner - outer) <= 1 && outer >= 5, `${n}: split evenly, never one alone (${inner}/${outer})`);
    }
    const c = L.arrangeCompact(stores(n));
    assert.equal(c.nodes.length, Math.min(8, n)); assert.equal(c.more, Math.max(0, n - 8));
  }
  // Every layout, every count: pills inside the hub, clear of each other, the coin and the product chips.
  const rect = (x, y, w, h) => ({ l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 });
  const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
  for (const [name, get] of [["single", (n) => L.arrange(stores(n))], ["wide", (n) => L.arrange(stores(n))], ["compact", (n) => L.arrangeCompact(stores(n))]]) {
    const lay = L.LAYOUTS[name];
    const pw = L.PILL.w * lay.u, ph = L.PILL.h * lay.u, cw = L.CHIP.w * lay.u, ch = L.CHIP.h * lay.u;
    const chips = lay.chips ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => rect(sx * (0.5 - cw / 2), sy * (lay.h / 2 - ch / 2), cw, ch)) : [];
    const counts = name === "single" ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : name === "wide" ? [11, 12, 13, 14, 15, 16, 17, 18, 19, 20] : [1, 2, 3, 4, 5, 6, 7, 8];
    for (const n of counts) {
      const pills = get(n).nodes.map((p) => rect(p.x, p.y, pw, ph));
      for (const a of pills) {
        assert.ok(a.l >= -0.5 && a.r <= 0.5 && a.t >= -lay.h / 2 && a.b <= lay.h / 2, `${name} ${n}: inside the hub`);
        const dx = Math.max(a.l, Math.min(0, a.r)), dy = Math.max(a.t, Math.min(0, a.b));
        assert.ok(Math.hypot(dx, dy) >= lay.coin, `${name} ${n}: clear of the coin`);
        for (const c of chips) assert.ok(apart(a, c), `${name} ${n}: clear of the product chips`);
      }
      for (let i = 0; i < pills.length; i++) for (let j = i + 1; j < pills.length; j++) assert.ok(apart(pills[i], pills[j]), `${name} ${n}: pills ${i} and ${j}`);
    }
  }
  const css = await read("../app/globals.css");
  assert.match(css, /max-width: calc\(21cqw \* var\(--u\)\)/, "pill width matches PILL.w");
  assert.match(css, /\.orbit-wide \.orbit-stage \{ --u: 0\.581; \}/);
  assert.match(css, /aspect-ratio: 1 \/ var\(--compact-h\); --u: 1\.19;/);
  const orbit = await read("../app/components/KonnectOrbit.tsx");
  assert.match(orbit, /process\.env\.MUNSHI_M_COIN === "1"/, "the coin, or the drawn monogram without it");
  assert.doesNotMatch(orbit + (await read("../app/konnect/page.tsx")), /TINTS|#5B8DEF|#E07BB0|#9B7BEA/, "no pink, purple or blue avatars");
  assert.equal(text.KONNECT_TEXT.howTitle, "How Konnect works");
  assert.deepEqual(text.KONNECT_TEXT.how.map((s) => s.title), ["Search once", "Munshi checks every store", "Go straight to the product"]);
  assert.equal(text.KONNECT_TEXT.ctaButton, "Get your store on Munshi Connect");
  assert.match(await read("../app/konnect/page.tsx"), /href="\/connect">\{T\.ctaButton\}/);
});

test("Konnect: one search box, two groups, dated partner prices and counted /go/ links", async () => {
  const page = await read("../app/konnect/page.tsx");
  assert.match(page, /<h2>\{T\.mart\}<\/h2>/); assert.match(page, /<h2>\{T\.partners\}<\/h2>/);
  assert.match(page, /href=\{`\/go\/\$\{p\.token\}`\}/);
  assert.match(page, /T\.priceAsOf\(p\.price_text, synced\(p\.synced_at\)\)/);
  assert.equal(text.KONNECT_TEXT.priceAsOf("Rs 5,900", "22 Nov, 10:00 am"), "Rs 5,900, as of 22 Nov, 10:00 am");
  assert.equal(text.KONNECT_TEXT.visit, "Visit store ↗");
  assert.match(page, /callAccounts<Result>\("konnect\/search", \{ query: q, ip \}\)/);
});

test("Konnect aura: one fixed-seed SVG, at most 150 elements, behind the text, brand colours only", async () => {
  const aura = await read("../app/components/KonnectAura.tsx");
  assert.match(aura, /className="konnect-aura" aria-hidden="true"/);
  assert.doesNotMatch(aura, /Math\.random|Date\.now/, "a fixed seed, so every render draws the same picture");
  const n = (name) => Number(aura.match(new RegExp(`const ${name} = ([0-9]+);`))[1]);
  // svg + drift group + spokes + mesh + 2 circles per endpoint + traffic + up to 4 product lines
  assert.ok(2 + n("SPOKES") + n("MESH") + 2 * n("SPOKES") + n("TRAFFIC") + 4 <= 150);
  assert.ok(n("SPOKES") >= 30 && n("SPOKES") <= 40 && n("MESH") >= 15 && n("MESH") <= 20 && n("TRAFFIC") === 10);
  assert.doesNotMatch(aura, /<text/, "no names, logos or text");
  const css = await read("../app/globals.css");
  assert.match(css, /\.konnect-aura \{ position: absolute;[^}]*z-index: -2; pointer-events: none;/);
  assert.match(css, /\.konnect-aura \.t-c \{ display: none; \}/, "tablet: about 20 lines");
  assert.match(css, /\.konnect-aura \.t-b, \.konnect-aura \.t-c, \.aura-product \{ display: none; \}/, "phone: about 12 lines");
  const block = css.slice(css.indexOf("KONNECT AURA"));
  assert.doesNotMatch(block, /#(?:E86A5B|5B8DEF)|rgb\(\s*(?:2[0-5]\d|1\d\d)\s*,\s*[0-9]{1,2}\s*,/i, "no red or blue");
});

test("contact section: Support, Management, Email; Founder on /about only; no owner wording", async () => {
  assert.equal(contact.CONTACT.support.who, "Munshi on WhatsApp");
  assert.equal(contact.CONTACT.management.display, "+92 319 9282619");
  for (const c of Object.values(contact.CONTACT)) assert.equal("purpose" in c, false, `${c.label} has no description line`);
  assert.equal(contact.FOUNDER.url, "https://www.linkedin.com/in/m-osman-abbasi-a3a4a6351/");
  const section = await read("../app/components/ContactSection.tsx");
  assert.match(section, /href=\{FOUNDER\.url\} target="_blank" rel="noopener noreferrer"/);
  assert.match(await read("../app/about/page.tsx"), /<ContactSection [^>]*withFounder/);
  for (const page of ["../app/connect/page.tsx", "../app/contact/page.tsx", "../app/components/Footer.tsx"]) assert.doesNotMatch(await read(page), /withFounder/, page);
  const visible = [...await sources("../app/"), ...await sources("../lib/")];
  for (const file of visible) {
    const lines = (await read(file)).split("\n").filter((l) => !/^\s*(\/\/|\/?\*|\{\/\*)/.test(l)).map((l) => l.replace(/\/\/.*$/, ""));
    assert.doesNotMatch(lines.join("\n"), /\bthe owner\b|"Owner"|>\s*Owner\b/i, `${file} still says owner`);
  }
});

test("the About page", async () => {
  const a = text.ABOUT_TEXT;
  assert.equal(a.tagline, "Har dukaan ka digital munshi.");
  assert.equal(a.intro, "Munshi is an AI sales assistant on WhatsApp that helps Pakistan's sellers list products, manage stock and answer buyers, in their own language.");
  assert.equal(a.mission, "To give every Pakistani seller, from a market shop to an online store, a digital munshi that runs their sales from WhatsApp.");
  assert.equal(a.vision, "A Pakistan where any shop can sell online just by speaking, and any buyer can find what they need just by asking.");
  assert.deepEqual(a.what.map((w) => w.href), ["/", "/konnect", "/connect"]);
  assert.deepEqual(a.how.map((h) => h.title), ["Speak or type", "Munshi lists it", "Buyers ask, Munshi finds"]);
  assert.deepEqual(a.values.map((v) => v.title), ["Seller first", "Built for Pakistan", "Trust and privacy", "People stay in control"]);
  assert.equal(text.RECOGNITION, "Winner, Build2Launch startup pitching competition, National Incubation Center (NIC) Karachi, 2026.");
  assert.equal(a.leadership, "Founded and led by M. Osman Abbasi.");
  const page = await read("../app/about/page.tsx");
  assert.doesNotMatch(JSON.stringify(a) + page, /Gul Plaza|25 sellers|The story/, "the story section is gone");
  const css = await read("../app/globals.css");
  assert.doesNotMatch(css, /background-attachment:\s*fixed/, "fixed layer, not background-attachment");
  assert.match(css, /\.scene-bg \{\s*position: fixed;/);
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\s*\[data-reveal="waiting"\]/, "the fade-in is off under reduced motion");
});

test("/about and /connect images are optional: the build checks for each file and draws a fallback", async () => {
  const config = await read("../next.config.ts");
  for (const file of ["about-bg.webp", "m-coin.webp"]) assert.match(config, new RegExp(`"brand", "${file.replace(".", "\.")}"`), file);
  const bg = await read("../app/components/SceneBackground.tsx");
  assert.match(bg, /process\.env\.MUNSHI_ABOUT_BG === "1"/);
  assert.match(bg, /<HeroBackdrop \/>/, "dark green with golden lines and dots without the picture");
  const coin = await read("../app/components/ConnectCoin.tsx");
  assert.match(coin, /process\.env\.MUNSHI_M_COIN === "1"/);
  assert.match(coin, /<MunshiLogo /, "the drawn monogram without the coin picture");
  const connect = await read("../app/connect/page.tsx");
  assert.match(connect, /<ConnectCoin \/>/);
  assert.match(connect, /tier\.featured \? " tier-featured" : ""/);
  assert.deepEqual(text.CONNECT_TEXT.tiers.filter((t) => t.featured).map((t) => t.name), ["Munshi Premium"]);
});

test("/connect polish: bigger coin, flat M watermark behind the tiers", async () => {
  const page = await read("../app/connect/page.tsx");
  assert.match(page, /<div className="tier-section">\s*\{\/\*[^]*?\*\/\}\s*<MunshiMonogram className="tier-watermark" \/>\s*<div className="tier-grid">/);
  assert.match(await read("../app/components/MunshiLogo.tsx"), /export function MunshiMonogram[^]*aria-hidden="true"/);
  const css = await read("../app/globals.css");
  assert.match(css, /\.tier-watermark \{[^}]*z-index: -1; pointer-events: none; color: #f3d27a; opacity: 0\.05; \}/);
  assert.match(css, /:root:not\(\[data-theme="dark"\]\) \.tier-watermark \{ color: #123e31; opacity: 0\.06; \}/);
  assert.match(css, /\.connect-coin \{[^}]*width: 400px;/);
});
