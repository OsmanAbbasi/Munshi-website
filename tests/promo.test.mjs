// Banner slides on the website: every value checked again before it reaches a page, the homepage
// layout rules, development-only mock data, and the placement and admin wiring of the banner row.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const load = async (file) => {
  const source = await readFile(new URL(file, import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
};
const model = await load("../lib/promo-model.ts");
const read = (file) => readFile(new URL(file, import.meta.url), "utf8");

const SUPABASE = "https://abc.supabase.co";
const PIC = `${SUPABASE}/storage/v1/object/public/promo/main-50000000-0000-4000-8000-000000000001.webp`;
const id = (n) => `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n, values = {}) => ({ id: id(n), slot_key: "home_main", interval_ms: 6000, mode: "designed", headline: "Winter sale", alt_text: "Winter sale", link_type: "none", href: null, bg_style: "green", text_side: "left", ...values });
const families = (slug) => ["electronics", "gaming"].includes(slug);

test("pictures only from this site's own banner bucket", () => {
  assert.equal(model.promoPicture(PIC, SUPABASE), PIC);
  assert.equal(model.promoPicture(PIC, "https://other.supabase.co"), null);
  assert.equal(model.promoPicture(PIC.replace("/promo/", "/product-images/"), SUPABASE), null);
  assert.equal(model.promoPicture("https://evil.example/x.webp", SUPABASE), null);
  assert.equal(model.promoPicture(`${PIC}?x=1`, SUPABASE), null);
});

test("links: internal paths and /go/ links only", () => {
  for (const ok of ["/", "/stores", "/products?family=gaming", "/store/daddu-charger", "/go/abc_D-1.sig_9-x"]) assert.equal(model.promoHref(ok), ok, ok);
  for (const bad of ["//evil.example", "https://evil.example", "javascript:alert(1)", "/a\\b", "/x y", "stores", "/go/not-a-token", "/a:b", null]) assert.equal(model.promoHref(bad), null, String(bad));
});

test("rows become slides; anything half-broken is left out", () => {
  const slots = model.slidesFromRows([
    row(1),
    row(2, { mode: "image", headline: null, image_desktop_url: PIC, image_mobile_url: "https://evil.example/m.webp", alt_text: "Picture" }),
    row(3, { mode: "image", image_desktop_url: "https://evil.example/x.webp" }),
    row(4, { headline: null }),
    row(5, { link_type: "store", href: null }),
    row(6, { link_type: "category", href: "/products?family=retired" }),
    row(7, { link_type: "category", href: "/products?family=gaming" }),
    row(8, { link_type: "external", href: "/go/aaa.bbb", slot_key: "home_side_top", interval_ms: 99999, sponsored: true }),
    row(9, { slot_key: "elsewhere" }),
    row(10, { id: "not-a-uuid" }),
    row(11, { link_type: "path", href: "//evil.example" }),
    row(12, { alt_text: "", headline: "Alt from headline" }),
  ], SUPABASE, families);
  assert.deepEqual(slots.home_main.map((s) => s.id), [id(1), id(2), id(7), id(12)]);
  const picture = slots.home_main[1];
  assert.deepEqual([picture.imageDesktop, picture.imageMobile, picture.headline], [PIC, null, null], "a foreign phone picture is dropped, not shown");
  assert.equal(slots.home_main[3].alt, "Alt from headline");
  const side = slots.home_side_top[0];
  assert.deepEqual([side.outbound, side.intervalMs, side.sponsored], [true, 6000, true]);
  assert.deepEqual(model.slidesFromRows("nonsense", SUPABASE, families), model.emptySlots());
});

test("homepage layout: hidden when empty, full width without sides, one side takes the height, square phones only with a phone picture", () => {
  const slide = (slot, extra = {}) => ({ id: id(1), slot, imageMobile: null, ...extra });
  const empty = model.emptySlots();
  assert.deepEqual(model.homeLayout(empty), { show: false });
  const mainOnly = model.homeLayout({ ...empty, home_main: [slide("home_main")] });
  assert.deepEqual([mainOnly.mainOnly, mainOnly.side.length, mainOnly.mobileSquare], [true, 0, false]);
  const oneSide = model.homeLayout({ ...empty, home_main: [slide("home_main", { imageMobile: PIC })], home_side_bottom: [slide("home_side_bottom")] });
  assert.deepEqual([oneSide.mainOnly, oneSide.side.length, oneSide.mobileSquare], [false, 1, true]);
  const sideOnly = model.homeLayout({ ...empty, home_side_top: [slide("home_side_top")], home_side_bottom: [slide("home_side_bottom")] });
  assert.deepEqual([sideOnly.sideOnly, sideOnly.side.length], [true, 2]);
  assert.deepEqual(model.homeLayout({ ...empty, deals_main: [slide("deals_main")] }), { show: false }, "the Deals slot is not on the homepage");
});

test("the banner row sits below the Konnect search and category chips, above Just listed; mocks are development only", async () => {
  const page = await read("../app/page.tsx");
  const konnect = page.indexOf('className="konnect-strip"');
  const chips = page.indexOf('className="category-row"');
  const banners = page.indexOf("<PromoSection");
  const latest = page.indexOf("latest-section");
  assert.ok(konnect < chips && chips < banners && banners < latest);
  const promo = await read("../lib/promo.ts");
  assert.match(promo, /process\.env\.NODE_ENV === "development" && mock !== undefined/);
  assert.match(promo, /tags: \[PROMO_TAG\], revalidate: 60/);
  assert.match(promo, /rpc\/munshi_promo_live/);
  assert.doesNotMatch(promo, /from\("promo_slides"\)|SERVICE_ROLE/);
  const mock = await read("../lib/promo-mock.ts");
  assert.ok((mock.match(/MOCK/g) || []).length >= 3, "mock slides are labelled");
});

test("carousel: pauses on hover, focus and hidden tabs, respects reduced motion, labelled controls; first main slide loads first", async () => {
  const carousel = await read("../app/components/promo/PromoCarousel.tsx");
  for (const needle of ["prefers-reduced-motion: reduce", "onMouseEnter", "onFocusCapture", "visibilitychange", 'aria-roledescription="carousel"', "aria-label={`Show banner ${i + 1} of ${count}`}", "aria-label={`Previous: ${label}`}", "inert={!active}", "count < 2"]) {
    assert.ok(carousel.includes(needle), needle);
  }
  const section = await read("../app/components/promo/PromoSection.tsx");
  assert.equal((section.match(/loadFirst/g) || []).length, 1, "only the main slot loads its first picture straight away");
  const view = await read("../app/components/promo/PromoSlideView.tsx");
  assert.match(view, /const loading = eager \? "eager" : "lazy";/);
  const css = await read("../app/globals.css");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.promo-item, \.promo-item\.active \{ transition: none; \} \}/);
});

test("admin: banner changes refresh the homepage at once; events are forwarded without trusting the page", async () => {
  const actions = await read("../app/admin/banner-actions.ts");
  assert.match(actions, /updateTag\(PROMO_TAG\)/);
  assert.match(actions, /adminCall</);
  const route = await read("../app/api/promo/events/route.ts");
  assert.match(route, /slice\(0, 20\)/);
  assert.match(route, /origin !== new URL\(request\.url\)\.origin/);
  const layout = await read("../app/admin/layout.tsx");
  assert.match(layout, /href="\/admin\/banners"/);
});
