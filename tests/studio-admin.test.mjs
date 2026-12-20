// Munshi Studio's admin screens. The pages are admins-only and call only the
// catalogue service's studio/* admin routes (no service key, no direct Supabase writes); the forms send exactly the
// fields the service validates; "Remove picture" needs a reason; the store sees a notice; the dashboard batch size and
// removed pictures follow the service.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const source = (file) => readFile(join(root, file), "utf8");
const FILES = ["app/admin/studio/page.tsx", "app/admin/studio/gallery/page.tsx", "app/components/admin/StudioAdmin.tsx", "lib/admin/studio.ts", "app/admin/actions.ts"];

test("Studio admin code: no service key, no direct Supabase, only the catalogue service's admin calls", async () => {
  for (const file of FILES) {
    const code = await source(file);
    assert.doesNotMatch(code, /SERVICE_ROLE|service_role|SUPABASE_SERVICE/i, file);
    assert.doesNotMatch(code, /createClient\(|\/rest\/v1\//, file);
  }
  const pages = (await source("app/admin/studio/page.tsx")) + (await source("app/admin/studio/gallery/page.tsx"));
  assert.match(pages, /adminPage<StudioAdminData>\("studio"\)/);
  assert.match(pages, /adminPage<\{ stores: StudioStore\[\] \}>\("studio\/stores"/);
  assert.match(pages, /adminPage<GalleryData>\("studio\/gallery"/);
  // The admin layout (not found for anyone who isn't an admin) wraps both pages, and the menu links to Studio.
  const layout = await source("app/admin/layout.tsx");
  assert.match(layout, /if \(!account\?\.admin\) notFound\(\)/);
  assert.match(layout, /href="\/admin\/studio">\{T\.nav\.studio\}/);
  assert.match(await source("lib/admin/text.ts"), /studio: "Studio"/);
});

test("Studio admin actions send the fields the service checks, and map its errors to plain text", async () => {
  const actions = await source("app/admin/actions.ts");
  assert.match(actions, /adminCall<Record<string, unknown>>\(`studio\/\$\{path\}`, payload\)/);
  assert.match(actions, /studioDone\("settings", payload,/);
  assert.match(actions, /studioDone\("switch", \{ store_kind: storeKind\(kind\), store_id: id\(storeId\)/);
  for (const route of ["studio/defaults", "studio/override", "studio/remove"]) assert.ok(actions.includes(`adminCall<{ changed: number }>("${route}"`) || actions.includes(`adminCall("${route}"`) || actions.includes(`adminCall<{ products: number }>("${route}"`), route);
  for (const setting of ["serper_credit_floor", "serpapi_monthly_cap", "ai_generation_daily_global", "studio_jobs_daily_global",
    "studio_batch_max_whatsapp", "studio_batch_max_dashboard", "studio_temp_link_days"]) assert.match(actions, new RegExp(`"${setting}"`));
  // SearXNG is sent only when its checkbox is on the form (an unchecked box sends nothing).
  assert.match(actions, /form\.has\("searxng_present"\)\) payload\.searxng_enabled = form\.get\("searxng_enabled"\) === "on"/);
  // An unchanged override is not sent (no audit noise); an empty box goes back to the default (null).
  assert.match(actions, /if \(value === was\) continue;/);
  assert.match(actions, /value: value === "" \? null : Number\(value\)/);
  assert.match(actions, /error === "invalid_limit" \? "invalid_limits"/);
  assert.match(actions, /reason: text\(form, "reason", 300\)/);
  const texts = await source("lib/accounts/text.ts");
  assert.match(texts, /invalid_limits: "Limits must be whole numbers from 0 to 10,000/);
  assert.match(texts, /invalid_setting: /);
});

test("the settings form keeps the service's ranges; the defaults table covers every limit and store type", async () => {
  const lib = await source("lib/admin/studio.ts");
  const ranges = { serper_credit_floor: [0, 100000], serpapi_monthly_cap: [0, 100000], ai_generation_daily_global: [0, 2000], studio_jobs_daily_global: [0, 100000],
    studio_batch_max_whatsapp: [1, 20], studio_batch_max_dashboard: [1, 50], studio_temp_link_days: [1, 7] };
  for (const [key, [min, max]] of Object.entries(ranges)) assert.match(lib, new RegExp(`key: "${key}",[^}]*min: ${min}, max: ${max},`), key);
  assert.match(lib, /STUDIO_LIMIT_KEYS = \["studio_images", "bg_removals", "image_searches", "ai_generations"\]/);
  assert.match(lib, /STORE_TYPES = \["mart_normal", "mart_verified", "mart_protected", "website"\]/);
  const ui = await source("app/components/admin/StudioAdmin.tsx");
  assert.match(ui, /name=\{`\$\{k\}\.\$\{t\}`\}/);
  assert.match(ui, /MEMORY_CAP_MB: Record<string, number> = \{ studio: 700, cutout: 900 \}/);
});

test("Remove picture needs a reason and a confirmation; the store sees a notice that names the listings", async () => {
  const ui = await source("app/components/admin/StudioAdmin.tsx");
  assert.match(ui, /removeStudioPicture\.bind\(null, item\.type, item\.id\)/);
  assert.match(ui, /name="reason" required minLength=\{3\} maxLength=\{300\}/);
  assert.match(ui, /confirm="Remove this picture from every listing/);
  const home = await source("app/seller/dashboard/page.tsx");
  assert.match(home, /studio_picture_removed: "Munshi removed a Studio picture from your listings\."/);
  assert.match(home, /studio_picture_removed: \{ text: "Check the product's pictures in", href: "\/seller\/dashboard\/products"/);
  // The logo/cover "upload a new one" line no longer follows every notice.
  assert.match(home, /NOTICE_NEXT\[notice\.kind\] \?/);
});

test("the dashboard follows the admin's batch size, and a removed picture can't be used", async () => {
  const workspace = await source("app/components/studio/StudioWorkspace.tsx");
  assert.match(workspace, /const max = Math\.min\(Math\.max\(Math\.trunc\(maxPictures\) \|\| DASHBOARD_MAX, 1\), DASHBOARD_MAX\)/);
  assert.match(workspace, /\.slice\(0, max\)/);
  assert.match(await source("app/seller/dashboard/studio/page.tsx"), /maxPictures=\{data\.max_pictures\}/);
  const batch = await source("app/components/studio/BatchView.tsx");
  assert.match(batch, /job\.status === "done" && job\.after_url && !job\.removed/);
  assert.match(batch, /Removed by Munshi/);
  assert.match(await source("lib/studio/model.ts"), /too_many_pictures: /);
});

test("each store's own limits are on its admin page", async () => {
  const panel = await source("app/components/admin/StudioPanel.tsx");
  assert.match(panel, /saveStudioOverrides\.bind\(null, kind, storeId\)/);
  assert.match(panel, /<StudioOverrideForm kind="seller" storeId=\{sellerId\}/);
});
