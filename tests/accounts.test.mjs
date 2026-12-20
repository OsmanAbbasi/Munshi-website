// Munshi Mart accounts: pure helpers and the rules the
// account code must keep (no service-role key, private pages, safe redirects).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { createHmac } from "node:crypto";
import ts from "typescript";

const load = async (file) => {
  const source = await readFile(new URL(file, import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
};
const model = await load("../lib/accounts/model.ts");
const text = await load("../lib/accounts/text.ts");

test("pending verifications round-trip and reject tampered values", () => {
  const value = { id: "10000000-0000-4000-8000-000000000001", ticket: "a".repeat(64), purpose: "buyer_signin", code: "MM-123456", expiresAt: "2026-11-21T12:00:00Z", name: "Ali", next: "/cart" };
  assert.deepEqual(model.decodePending(model.encodePending(value)), value);
  for (const bad of [{ ...value, ticket: "x" }, { ...value, purpose: "admin" }, { ...value, code: "123456" }, { ...value, id: "1" }]) {
    assert.equal(model.decodePending(model.encodePending(bad)), null);
  }
  assert.equal(model.decodePending("not base64 json"), null);
  assert.equal(model.decodePending(model.encodePending({ ...value, next: "https://evil.example" })).next, "/account");
});

test("sign-in redirects stay on this website", () => {
  assert.equal(model.safeNext("/cart"), "/cart");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", null, "/x\ny"]) assert.equal(model.safeNext(bad), "/account", String(bad));
});

test("the WhatsApp link fills in only the code, for Munshi's number", () => {
  assert.equal(model.verificationLink("923460392313", "MM-482913"), "https://wa.me/923460392313?text=MM-482913");
});

test("client IP, names, passwords and masked numbers", () => {
  assert.equal(model.clientIp("203.0.113.9, 10.0.0.1", null), "203.0.113.9");
  assert.equal(model.clientIp(null, "2001:db8::1"), "2001:db8::1");
  assert.equal(model.clientIp("<script>", null), "unknown");
  assert.equal(model.cleanName("  Ali‮   Raza  "), "Ali Raza");
  assert.equal(model.passwordProblem("short", "short"), "weak_password");
  assert.equal(model.passwordProblem("long enough", "different"), "password_mismatch");
  assert.equal(model.passwordProblem("long enough", "long enough"), null);
  assert.equal(model.passwordProblem("é".repeat(40), "é".repeat(40)), "weak_password", "bcrypt's 72-byte limit");
  assert.equal(model.maskedPhone("+923001234567"), "+92 300 ****567");
  assert.equal(model.maskedPhone(null), "");
});

test("accounts come only from Supabase-verified user data; admin only from app_metadata", () => {
  const id = "10000000-0000-4000-8000-000000000001";
  assert.deepEqual(model.accountFromUser({ id, app_metadata: { phone_e164: "+923001234567", role: "admin" } }), { userId: id, phone: "+923001234567", admin: true });
  assert.equal(model.accountFromUser({ id, app_metadata: {}, user_metadata: { role: "admin" } }).admin, false);
  assert.equal(model.accountFromUser({ id: "x" }), null);
});

test("requests to the catalogue service use the same signature it verifies", async () => {
  const headers = await model.signedHeaders("s".repeat(40), '{"a":1}', 1700000000000);
  const expected = createHmac("sha256", "s".repeat(40)).update('1700000000000.{"a":1}').digest("hex");
  assert.deepEqual(headers, { "X-Munshi-Timestamp": "1700000000000", "X-Munshi-Signature": `v1=${expected}` });
});

test("every service error code has a readable message", () => {
  for (const code of ["invalid_phone", "rate_limited", "not_verified", "verification_expired", "verification_failed", "verification_used", "verification_invalid", "invalid_credentials", "weak_password", "invalid_store_name", "terms_required", "store_linked_elsewhere", "no_seller_account", "not_configured", "unavailable"]) {
    assert.ok(text.ERRORS[code], code);
  }
  assert.equal(text.errorText("something new"), text.ERRORS.unavailable);
});

async function files(dir) {
  const out = [];
  for (const entry of await readdir(new URL(dir, import.meta.url), { withFileTypes: true })) {
    const path = `${dir}${entry.name}`;
    if (entry.isDirectory()) out.push(...await files(`${path}/`));
    else if (/\.(tsx?|mjs)$/.test(entry.name)) out.push(path);
  }
  return out;
}

test("the website never uses a service-role key, and account code is server-only", async () => {
  for (const file of [...await files("../app/"), ...await files("../lib/"), "../proxy.ts"]) {
    const source = await readFile(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /SERVICE_ROLE|service_role/, file);
  }
  for (const file of ["../lib/accounts/service.ts", "../lib/accounts/session.ts", "../lib/accounts/flow.ts"]) {
    assert.match(await readFile(new URL(file, import.meta.url), "utf8"), /^import "server-only";/, file);
  }
  const actions = await readFile(new URL("../app/account/actions.ts", import.meta.url), "utf8");
  assert.match(actions, /^"use server";/);
  assert.doesNotMatch(actions, /NEXT_PUBLIC_ACCOUNTS|console\.log/);
  const flow = await readFile(new URL("../app/components/VerifyFlow.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(flow, /ticket/, "the browser script never sees the verification ticket");
});

test("account pages are not indexed, and the session refresh runs only on account pages", async () => {
  for (const page of ["signin", "account", "seller/register", "seller/signin", "seller/reset-password", "seller/account"]) {
    assert.match(await readFile(new URL(`../app/${page}/page.tsx`, import.meta.url), "utf8"), /PRIVATE_PAGE/, page);
  }
  const proxy = await readFile(new URL("../proxy.ts", import.meta.url), "utf8");
  const matcher = proxy.slice(proxy.indexOf("matcher"));
  assert.doesNotMatch(matcher, /"\/products|"\/stores|"\/"|"\/seller\/:|"\/:path/, "catalogue and public store pages are untouched");
});

test("the published seller terms are version 1.2, filled in, and show no phone number", async () => {
  const terms = await load("../lib/accounts/terms.ts");
  assert.equal(text.SELLER_TERMS_VERSION, "1.2");
  assert.equal(terms.TERMS_EFFECTIVE, "1 January 2027");
  const all = [terms.TERMS_INTRO, ...terms.TERMS.flatMap((section) => [section.title, ...section.blocks.flatMap((block) => block.list || [block.text])])].join(" | ");
  assert.doesNotMatch(all, /\[|\]|Draft for review|lawyer|effective date/i, "no unfilled placeholders or draft notes");
  assert.doesNotMatch(all, /\+?92\s?3\d{2}|03\d{2}\s?\d{7}/, "no phone number on the public page");
  assert.match(all, /5% of the order total, with a minimum of Rs 50/);
  // The Studio reminder, the same line Munshi sends on WhatsApp when Studio is first switched on.
  assert.match(all, /You’re responsible for the pictures you publish, including pictures Munshi finds online\./);
  // The public support address; the seller support address stays in the dashboard.
  assert.match(all, /6\.9 Contact: support@munshipk\.com\./);
  assert.doesNotMatch(all, /sellersupport@|gmail/);
  assert.equal(terms.TERMS.length, 6);
});

test("every response gets the security headers, and no X-Powered-By", async () => {
  const { SECURITY_HEADERS } = await import("../lib/security-headers.ts");
  const headers = Object.fromEntries(SECURITY_HEADERS.map((h) => [h.key, h.value]));
  assert.match(headers["Content-Security-Policy"], /frame-ancestors 'self'/);
  assert.match(headers["Content-Security-Policy"], /object-src 'none'/);
  assert.doesNotMatch(headers["Content-Security-Policy"], /script-src|default-src/, "no rule that could block the site's own scripts");
  assert.equal(headers["X-Frame-Options"], "SAMEORIGIN");
  assert.equal(headers["X-Content-Type-Options"], "nosniff");
  assert.match(headers["Strict-Transport-Security"], /^max-age=\d{8}/);
  assert.match(headers["Permissions-Policy"], /camera=\(\)/);
  assert.equal(headers["Referrer-Policy"], undefined, "left to the browser, so /go/ and /g/ keep no-referrer");
  const config = await readFile(new URL("../next.config.ts", import.meta.url), "utf8");
  assert.match(config, /poweredByHeader: false/);
  assert.match(config, /source: "\/:path\*", headers: SECURITY_HEADERS/);
});

test("sign-out ends the session at Supabase Auth, then deletes the cookies", async () => {
  const session = await readFile(new URL("../lib/accounts/session.ts", import.meta.url), "utf8");
  const end = session.slice(session.indexOf("export async function endSession"));
  assert.match(end, /\/auth\/v1\/logout\?scope=local/);
  assert.match(end, /apikey: key, Authorization: `Bearer \$\{token\}`/);
  assert.ok(end.indexOf("revokeSession(") < end.indexOf("clearSession()"), "revoked before the cookies go");
  assert.match(end, /catch \{/, "the cookies are deleted even when Auth is unreachable");
  const actions = await readFile(new URL("../app/account/actions.ts", import.meta.url), "utf8");
  assert.match(actions, /export async function signOut\(\) \{\n  await endSession\(\);/);
});

test("crawlers, link previews and scripts are not recorded; one IP is capped per minute", async () => {
  const { automatedAgent, withinRecordBudget } = await load("../lib/traffic.ts").catch(async () => {
    // traffic.ts imports server-only modules; test the two pure helpers from its source.
    const source = await readFile(new URL("../lib/traffic.ts", import.meta.url), "utf8");
    const start = source.indexOf("const AUTOMATED");
    const body = source.slice(start, source.indexOf("/** Whether this request's view"));
    const output = ts.transpileModule(`${body}\nexport { automatedAgent, withinRecordBudget };`, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    return import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
  });
  for (const agent of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "WhatsApp/2.23.20.0", "facebookexternalhit/1.1", "curl/8.4.0", "python-requests/2.31", "Mozilla/5.0 HeadlessChrome/120", "", null]) {
    assert.equal(automatedAgent(agent), true, String(agent));
  }
  assert.equal(automatedAgent("Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"), false);
  assert.equal(automatedAgent("Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 Telegram-Android/11.2.0"), false, "people in Telegram's own browser are counted");
  assert.equal(automatedAgent("TelegramBot (like TwitterBot)"), true, "Telegram's link preview is not");
  assert.equal(automatedAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"), false);
  const t0 = 1_000_000;
  for (let i = 0; i < 300; i++) assert.equal(withinRecordBudget("9.9.9.9", t0 + i), true);
  assert.equal(withinRecordBudget("9.9.9.9", t0 + 400), false, "the 301st in a minute is not sent");
  assert.equal(withinRecordBudget("8.8.8.8", t0 + 100), true, "other visitors are not affected");
  assert.equal(withinRecordBudget("9.9.9.9", t0 + 60_000), true, "a new minute");
  for (const page of ["../app/products/[id]/page.tsx", "../app/products/page.tsx", "../app/store/[slug]/page.tsx"]) {
    assert.match(await readFile(new URL(page, import.meta.url), "utf8"), /if \(await shouldRecord\(ip\)\) after\(/, page);
  }
  assert.match(await readFile(new URL("../app/api/promo/events/route.ts", import.meta.url), "utf8"), /automatedAgent\(request\.headers\.get\("user-agent"\)\) \|\| !withinRecordBudget\(ip\)/);
});
