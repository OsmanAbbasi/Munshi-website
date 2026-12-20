// Admin panel and Stats: admin pages answer "not found"
// to everyone else, no key or trusted role decision lives on this site, credentials are
// write-only, and the monthly report is a valid CSV and PDF.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { reportCsv, reportPdf, pdfText } from "../lib/admin/report.ts";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");

test("the admin area is 404 for non-admins and the service decides again on every call", async () => {
  const layout = await read("../app/admin/layout.tsx");
  assert.match(layout, /if \(!account\?\.admin\) notFound\(\);/);
  const api = await read("../lib/admin/api.ts");
  assert.match(api, /if \(!account\?\.admin\) return \{ ok: false, error: "not_found" \};/);
  assert.match(api, /notFound\(\)/);
  assert.match(api, /callAccounts<T>\(`admin\/\$\{path\}`/);
  for (const file of ["../app/admin/actions.ts", "../lib/admin/api.ts", "../app/admin/report/route.ts"]) {
    assert.doesNotMatch(await read(file), /SERVICE_ROLE|service_role|sb_secret|app_metadata/i, file);
  }
  assert.match(await read("../app/robots.ts"), /"\/admin"/);
  assert.match(await read("../proxy.ts"), /"\/admin\/:path\*"/);
});

test("every admin page lives under the guarded layout, and store keys are never shown", async () => {
  const pages = (await readdir(new URL("../app/admin", import.meta.url), { recursive: true })).filter((f) => f.endsWith("page.tsx"));
  assert.ok(pages.length >= 10);
  const integrations = await read("../app/admin/integrations/page.tsx");
  assert.match(integrations, /name="consumer_secret" type="password"/);
  assert.doesNotMatch(integrations, /defaultValue=\{i\.(consumer|credentials)/);
  assert.match(await read("../app/seller/dashboard/layout.tsx"), /href="\/seller\/dashboard\/stats"/);
});

test("the monthly report: CSV with the utm tags, and a well-formed one-page PDF", () => {
  const report = {
    store_name: "Shop, \"Lahore\"", kind: "integration", month: "2026-11-01",
    stats: { month: "2026-11-01", searches_appeared: 12, impressions: 40, clicks: 7, views: 0, orders: 0, outbound_clicks: 5, final: false, top_searched: [], top_ordered: [], missed_demand: [],
      utm: [{ utm_source: "munshi", utm_medium: "konnect", utm_campaign: "konnect", outbound_clicks: 5 }] },
  };
  const csv = reportCsv(report);
  assert.match(csv, /^Field,Value\r\nStore,"Shop, ""Lahore"""\r\n/);
  assert.match(csv, /Outbound clicks \(sent to the store's website\),5/);
  assert.match(csv, /utm_source=munshi&utm_medium=konnect&utm_campaign=konnect/);
  assert.match(reportCsv({ ...report, store_name: "=HYPERLINK(1)" }), /Store,"'=HYPERLINK\(1\)"/, "no spreadsheet formulas");
  const pdf = new TextDecoder().decode(reportPdf(report));
  assert.ok(pdf.startsWith("%PDF-1.4\n") && pdf.trimEnd().endsWith("%%EOF"));
  const xref = Number(pdf.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.slice(xref, xref + 4), "xref", "the cross-reference offset is exact");
  assert.match(pdf, /\(Munshi monthly store report\) Tj/);
});

test("add a website: test connection (nothing saved), save switched off, then preview and separate switches", async () => {
  const add = await read("../app/components/admin/AddWebsite.tsx");
  assert.match(add, /formAction=\{runProbe\}/);
  assert.match(add, /formAction=\{runAdd\}/);
  assert.match(add, /name="base_url" \{\.\.\.bind\("base_url"\)\} type="url"/);
  assert.match(add, /name="aliases"/);
  assert.doesNotMatch(add, /name="show_on_konnect"|name="show_on_whatsapp"/, "saved switched off; switches come after the preview");
  const page = await read("../app/admin/integrations/page.tsx");
  for (const name of ["enabled", "show_on_whatsapp", "show_on_konnect", "show_images_on_konnect"]) assert.match(page, new RegExp(`name="${name}"`));
  assert.match(page, /<ProductPreview integrationId=\{i\.id\} \/>/);
  assert.match(add, /name="consumer_secret" type="password" autoComplete="new-password"/, "keys write-only");
  const actions = await read("../app/admin/actions.ts");
  assert.ok(actions.includes('("integrations/probe", website(form), STORE_READ_MS)'), "store reads wait longer than the usual 20 s");
  assert.ok(actions.includes('("integrations/create", website(form))'));
  assert.match(await read("../app/admin/integrations/page.tsx"), /<AddWebsite \/>/);
});

test("delete a store: typed slug, confirm dialog, danger button; the add form keeps its fields until saved", async () => {
  const page = await read("../app/admin/integrations/page.tsx");
  assert.match(page, /action=\{deleteIntegration\.bind\(null, i\.id\)\}/);
  assert.match(page, /name="confirm_slug"/);
  assert.match(page, /danger confirm=/);
  const actions = await read("../app/admin/actions.ts");
  assert.ok(actions.includes('"integrations/delete", { integration_id: id(integrationId), confirm_slug:'));
  const add = await read("../app/components/admin/AddWebsite.tsx");
  assert.doesNotMatch(add, /defaultValue/, "controlled fields survive Test connection");
  assert.match(add, /if \(added\.saved\) setValues\(EMPTY\)/);
});

test("find settings: a button beside Test connection, a report with notes, Use these settings, and a guide", async () => {
  const add = await read("../app/components/admin/AddWebsite.tsx");
  assert.match(add, /formAction=\{runDiscover\}/);
  assert.match(add, /onClick=\{applyFound\}/);
  assert.match(add, /What the settings and reports mean/);
  const actions = await read("../app/admin/actions.ts");
  assert.ok(actions.includes('adminCall<NonNullable<DiscoverState["found"]>>("integrations/discover", { base_url: text(form, "base_url", 300)'), "only the link and test word are sent");
});

test("store cards grey out mode and search choices the platform can't serve", async () => {
  const fields = await read("../app/components/admin/StrategyFields.tsx");
  const page = await read("../app/admin/integrations/page.tsx");
  assert.match(page, /<StrategyFields platform=\{i\.platform\} mode=\{i\.mode\} strategy=\{i\.search_strategy\} \/>/);
  assert.match(fields, /disabled=\{!strategies\.includes\(value\)/);
});

test("report text is escaped in the PDF and in the CSV", () => {
  assert.equal(pdfText("Shop (Lahore) \\ 2"), "Shop \\(Lahore\\) \\\\ 2");
  assert.equal(pdfText("Café"), "Caf?");
  const base = { kind: "mart", month: "2026-11-01", stats: {} };
  for (const name of ["Shop (Lahore)", "Back\\slash", "Odd ) ( order", "Ends with \\"]) {
    const pdf = new TextDecoder().decode(reportPdf({ ...base, store_name: name }));
    // The first value column is the store name: a PDF string with only escaped brackets and backslashes inside.
    const shown = pdf.match(/330 \d+ Td \(((?:[^()\\]|\\.)*)\) Tj/)[1];
    assert.equal(shown.replace(/\\(.)/g, "$1"), name, "the PDF string decodes back to the name");
  }
  assert.match(reportCsv({ ...base, store_name: "\t=1+1" }), /Store,"'\t=1\+1"/);
});

test("store health: the service's verdict is shown on the admin home and each store card; no rule is copied here", async () => {
  const health = await read("../app/components/admin/StoreHealth.tsx");
  assert.doesNotMatch(health, /sync_failed_runs|interval|>=\s*\d|RULES/, "thresholds live in the service");
  assert.match(health, /href=\{`\/admin\/integrations#store-\$\{s\.slug\}`\}/);
  assert.match(await read("../app/admin/page.tsx"), /<StoreHealthBox report=\{data\.store_health\} \/>/);
  const integrations = await read("../app/admin/integrations/page.tsx");
  assert.match(integrations, /id=\{`store-\$\{i\.slug\}`\}/);
  assert.match(integrations, /<HealthBadge health=\{i\.health\} \/>/);
  assert.match(integrations, /name="health_check_word"/);
  const actions = await read("../app/admin/actions.ts");
  assert.match(actions, /form\.has\("health_check_word"\) \? \{ health_check_word: text\(form, "health_check_word", 40\) \}/, "only sent when the card shows the box");
  assert.match(await read("../lib/accounts/text.ts"), /invalid_check_word:/);
});
