// Store links, sharing, and ratings and reviews on the website. The rules themselves
// are tested in the backend (reviews-db, reviews, review-prompts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const load = async (file, replacements = []) => {
  let source = await read(file);
  for (const [from, to] of replacements) source = source.replace(from, to);
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
};
const model = await load("../lib/catalog-model.ts", [['import { placeProduct, familyFromSlug } from "./taxonomy";', "const placeProduct = () => ({}); const familyFromSlug = () => null;"]]);

test("store links: readable /store/<slug> when known, the old /seller/<id> link otherwise; ratings only when real", () => {
  const id = "10000000-0000-4000-8000-000000000001";
  assert.equal(model.sellerHref(id, "daddu-charger"), "/store/daddu-charger");
  assert.equal(model.sellerHref(id), `/seller/${id}`);
  for (const bad of ["ab", "Has Space", "-x-", "double--hyphen", "a".repeat(41), null]) assert.equal(model.sellerHref(id, bad), `/seller/${id}`, String(bad));
  assert.deepEqual(model.ratingFrom({ total_ratings: 4, average: "4.25" }), { count: 4, average: 4.25 });
  assert.deepEqual(model.ratingFrom([{ total_ratings: 2, average: 5 }]), { count: 2, average: 5 });
  assert.equal(model.ratingFrom({ total_ratings: 0, average: null }), null);
  assert.equal(model.ratingFrom(null), null);
});

test("the old store link is a permanent (301) redirect that keeps the filters; store pages use the readable link", async () => {
  const route = await read("../app/seller/[id]/route.ts");
  assert.match(route, /NextResponse\.redirect\(target, 301\)/);
  assert.match(route, /for \(const key of \["search", "category", "family", "sub", "sort", "page", "ref"\]\)/);
  const page = await read("../app/store/[slug]/page.tsx");
  assert.match(page, /permanentRedirect\(/, "an earlier link of the store redirects to its current one");
  assert.match(page, /alternates: \{ canonical: path \}/);
  assert.match(page, /twitter: \{ card: "summary_large_image"/);
  assert.match(page, /firstParam\(filters\.ref\) === "share"/);
  assert.match(page, /callAccounts\("analytics\/store-view", \{ seller_id: seller\.id, ref: "share", ip \}\)/);
  const catalog = await read("../lib/catalog.ts");
  assert.match(catalog, /sellers\(id,store_name,avatar_url,store_slug,paused_until,verified_badge,disputes_lost,munshi_note,search_penalty,protected_enabled,featured_rank,featured_until\),product_rating_summary\(total_ratings,average\)/);
  assert.match(catalog, /from\("store_slug_aliases"\)\.select\("seller_id"\)/);
  assert.match(catalog, /const SELLER_FIELDS = "id,store_name,avatar_url,cover_url,store_slug,city,paused_until,verified_badge,disputes_lost,munshi_note,search_penalty,protected_enabled,featured_rank,featured_until";/, "explicit public columns only");
  for (const file of ["../app/stores/page.tsx", "../app/sitemap.ts", "../app/page.tsx"]) assert.match(await read(file), /sellerHref\(store\.seller\.id, store\.seller\.store_slug\)/, file);
});

test("share: the native sheet on touch screens, otherwise WhatsApp, Facebook, X and Copy link; links carry ?ref=share", async () => {
  const share = await read("../app/components/ShareButton.tsx");
  assert.match(share, /u\.searchParams\.set\("ref", "share"\)/);
  assert.match(share, /matchMedia\?\.\("\(pointer: coarse\)"\)\.matches/);
  assert.match(share, /navigator\.share\(\{ title, text, url: link \}\)/);
  for (const target of ["https://wa.me/?text=", "https://www.facebook.com/sharer/sharer.php?u=", "https://x.com/intent/post?text="]) assert.ok(share.includes(target), target);
  assert.match(share, /navigator\.clipboard\.writeText\(link\)/);
  assert.match(share, /\{copied \? "Copied" : "Copy link"\}/);
  assert.match(await read("../app/store/[slug]/page.tsx"), /<ShareButton url=\{url\}/);
  assert.match(await read("../app/products/[id]/page.tsx"), /<ShareButton/);
  const og = await read("../app/store/[slug]/opengraph-image.tsx");
  assert.match(og, /SHOP ON \{BRAND\.toUpperCase\(\)\}/);
  assert.match(og, /\.slice\(0, 3\)\.map\(\(p\) => photo\(p\.image_urls\[0\], 300\)\)/, "up to 3 product photos");
  assert.match(og, /seller\?\.city/);
});

test("public reviews come only from the public views and summaries, with the anonymous key", async () => {
  const lib = await read("../lib/reviews.ts");
  for (const source of ["seller_rating_summary", "public_seller_reviews", "public_product_reviews"]) assert.ok(lib.includes(`from("${source}")`), source);
  assert.doesNotMatch(lib, /from\("(seller_reviews|product_reviews|review_disputes|review_replies)"\)/);
  assert.match(lib, /NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  assert.doesNotMatch(lib, /SERVICE_ROLE/i);
  assert.match(lib, /export const NEW_SELLER_BELOW = 3;/);
  const list = await read("../app/components/ReviewList.tsx");
  assert.match(list, /const isNew = rating\.count < NEW_SELLER_BELOW;/, "\"New seller\" until 3 ratings");
  assert.match(list, /\{rating\.positivePct\}% positive/);
  assert.match(list, /The comment was hidden by Munshi\. The rating still counts\./);
  assert.match(list, /Note from Munshi/);
  assert.match(await read("../app/components/ProductCard.tsx"), /<RatingBadge average=\{product\.rating\.average\} count=\{product\.rating\.count\} \/>/);
});

test("buyers rate delivered orders; stores reply and report; admins decide; every call carries the person's own token", async () => {
  const actions = await read("../app/review-actions.ts");
  assert.match(actions, /^"use server";/);
  assert.match(actions, /ordersCall<\{ hidden\?: boolean \}>\("buyer\/reviews\/save"/);
  assert.match(actions, /dashboardCall<\{ hidden\?: boolean \}>\("seller\/reviews\/reply"/);
  assert.doesNotMatch(actions, /service_role|SUPABASE_SERVICE/i);
  const forms = await read("../app/components/reviews/OrderReviewForms.tsx");
  assert.match(forms, /<ReviewUpload role="buyer" kind="photo"/);
  assert.match(forms, /label="Report this reply"/);
  const layout = await read("../app/seller/dashboard/layout.tsx");
  assert.match(layout, /dashboardCall<\{ new_reviews: number; store_slug: string \| null \}>\("seller\/reviews\/badge"\)/);
  assert.match(layout, /href=\{`\/store\/\$\{slug\}`\} target="_blank" rel="noopener noreferrer"/, "View your store opens a new tab");
  assert.match(await read("../app/seller/dashboard/page.tsx"), /href=\{`\/store\/\$\{data\.seller\.store_slug\}`\} target="_blank"/);
  const reviews = await read("../app/seller/dashboard/reviews/page.tsx");
  for (const filter of ['name="type"', 'name="stars"', 'name="replied"', 'name="product"']) assert.ok(reviews.includes(filter), filter);
  const admin = await read("../app/admin/reviews/[id]/page.tsx");
  assert.match(admin, /adminPage<Detail>\("reviews\/dispute"/);
  for (const decision of ['value="keep"', 'value="remove_reply"', 'value="hide_text"', 'value="remove_review"']) assert.ok(admin.includes(decision), decision);
  assert.match(await read("../app/admin/actions.ts"), /const final = decision === "keep" && note \? "admin_note" : decision;/);
  assert.match(await read("../app/admin/layout.tsx"), /<Link href="\/admin\/reviews">\{T\.nav\.reviews\}<\/Link>/);
});

test("one form needs store, delivery and every product; 4 photos; 5 MB images; admin proofs and moderation", async () => {
  const forms = await read("../app/components/reviews/OrderReviewForms.tsx");
  assert.match(forms, /const missing = !storeRating \|\| !deliveryRating \|\| items\.some\(\(i\) => !i\.rating\);/, "all three are required");
  assert.match(forms, /name="store-rating"/); assert.match(forms, /name="delivery-rating"/); assert.match(forms, /name=\{`item-\$\{item\.id\}`\}/);
  assert.match(forms, /saveOrderReview\(data\.order\.id/, "saved together");
  const rules = await read("../lib/seller/photo-rules.ts");
  assert.match(rules, /smallBytes: 5 \* 1024 \* 1024,/); assert.match(rules, /maxReviewPhotos: 4,/); assert.match(rules, /maxEvidence: 3,/);
  const upload = await read("../app/components/reviews/ReviewUpload.tsx");
  assert.match(upload, /const max = limit \?\? \(kind === "photo" \? PHOTO_LIMITS\.maxReviewPhotos : PHOTO_LIMITS\.maxEvidence\);/);
  assert.match(upload, /fileProblem\(file, PHOTO_LIMITS\.smallBytes\)/, "checked before upload too");
  assert.match(upload, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(await read("../app/components/ProofUpload.tsx"), /fileProblem\(file, PHOTO_LIMITS\.smallBytes\)/);
  assert.match(await read("../app/orders/actions.ts"), /fileProblem\(\{ type, size \}, PHOTO_LIMITS\.smallBytes\)/);
  const admin = await read("../app/admin/orders/[id]/page.tsx");
  assert.match(admin, /<h2>Payment proofs<\/h2>/);
  const all = await read("../app/admin/reviews/all/page.tsx");
  for (const action of ['"remove_photo", p.path', '"hide_comment", null', '"remove_review", null']) assert.ok(all.includes(action), action);
  assert.match(await read("../app/admin/actions.ts"), /done\("reviews\/moderate"/);
  const list = await read("../app/components/ReviewList.tsx");
  assert.match(list, /rating\.delivery \? \(/, "delivery has its own average");
  assert.match(await read("../lib/reviews.ts"), /delivery_total,delivery_average/);
});

test("tracking or self delivery; I received my order; disputes on both sides; admin queue", async () => {
  const actions = await read("../app/components/seller/OrderActions.tsx");
  assert.match(actions, /value="courier"/); assert.match(actions, /I deliver myself \/ my rider/);
  assert.match(actions, /name="tracking" required/);
  const store = await read("../app/seller/dashboard/actions.ts");
  assert.match(store, /tracking: field\(form, "tracking"\)\.slice\(0, 40\)/);
  const text = await read("../lib/orders/text.ts");
  assert.match(text, /export const COURIERS = \["TCS", "Leopards"/);
  assert.match(text, /Delivered: waiting for the buyer to confirm \(automatic after 10 days\)/);
  const buyer = await read("../app/orders/[orderId]/page.tsx");
  assert.match(buyer, /<ReceivedButton orderId=\{order\.id\} \/>/);
  assert.match(buyer, /order\.received_at && !deliveryDisputeOpen \? <p><Link className="btn btn-primary btn-sm" href=\{`\/orders\/\$\{order\.id\}\/review`\}>Rate your order/, "reviews after received, not while disputed");
  assert.match(buyer, /Date\.parse\(order\.received_at\) > Date\.now\(\) - 7 \* 86_400_000/, "disputes within 7 days of receiving");
  const seller = await read("../app/seller/dashboard/orders/[orderId]/page.tsx");
  assert.match(seller, /<OrderDisputes role="seller"/);
  assert.match(seller, /order\.payment_method === "manual_transfer"/, "stores raise payment disputes on transfer orders");
  const disputes = await read("../app/components/orders/OrderDisputes.tsx");
  assert.match(disputes, /kind="evidence"/); assert.match(disputes, /Munshi&rsquo;s decision \(final\)/);
  const actionsFile = await read("../app/order-dispute-actions.ts");
  for (const path of ["buyer/orders/received", "buyer/orders/dispute", "seller/orders/dispute", "buyer/orders/dispute/respond", "seller/orders/dispute/respond"]) assert.ok(actionsFile.includes(`"${path}"`), path);
  const admin = await read("../app/admin/disputes/[id]/page.tsx");
  assert.match(admin, /adminPage<Detail>\("order-disputes\/get"/);
  assert.match(admin, /<PersonCard title="Store"/); assert.match(admin, /p\.phone/, "both accounts with their numbers");
  assert.match(await read("../app/admin/actions.ts"), /done\("order-disputes\/decide"/);
  assert.match(await read("../app/admin/layout.tsx"), /<Link href="\/admin\/disputes">\{T\.nav\.disputes\}<\/Link>/);
});

test("admin warnings, timed suspensions and bans; paused stores say so; the store sees why", async () => {
  const actions = await read("../app/admin/actions.ts");
  assert.match(actions, /done\("accounts\/act"/);
  const panel = await read("../app/components/admin/AccountActions.tsx");
  assert.match(panel, /accounts\/history/);
  for (const kind of ["warning", "suspension", "ban", "lift"]) assert.match(panel, new RegExp(kind), kind);
  assert.match(panel, /24/); assert.match(panel, /48/); assert.match(panel, /custom_hours/);
  assert.match(panel, /id="account-actions"/);
  assert.match(await read("../app/admin/sellers/[id]/page.tsx"), /<AccountActions role="seller"/);
  assert.match(await read("../app/admin/buyers/[id]/page.tsx"), /<AccountActions role="buyer"/);
  assert.match(await read("../app/admin/buyers/page.tsx"), /\/admin\/buyers\/\$\{b\.id\}/);
  const disputes = await read("../app/admin/disputes/[id]/page.tsx");
  assert.match(disputes, /#account-actions/);
  const paused = await read("../app/components/StorePaused.tsx");
  assert.match(paused, /Orders and questions are paused/);
  assert.doesNotMatch(paused, /reason/, "the public never sees the suspension reason");
  assert.match(await read("../app/store/[slug]/page.tsx"), /<StorePaused until=\{seller\.paused_until\}/);
  assert.match(await read("../app/products/[id]/page.tsx"), /<StorePaused until=\{product\.sellers\?\.paused_until\}/);
  const dash = await read("../app/seller/dashboard/page.tsx");
  assert.match(dash, /data\.restriction\?\.reason/);
  const text = await read("../lib/accounts/text.ts");
  for (const code of ["account_suspended", "store_suspended", "account_banned"]) assert.match(text, new RegExp(code + ":"), code);
});

test("a banned store stays listed until an admin hides it, shows it again or deletes it forever (DELETE typed)", async () => {
  const panel = await read("../app/components/admin/AccountActions.tsx");
  for (const label of ["Hide store and products", "Show again", "Delete forever"]) assert.match(panel, new RegExp(label), label);
  assert.match(panel, /name="confirm"/);
  assert.doesNotMatch(panel, /A ban hides the store/, "a ban no longer hides products by itself");
  const actions = await read("../app/admin/actions.ts");
  assert.match(actions, /done\("sellers\/visibility"/);
  assert.match(actions, /action === "delete" \? \{ confirm:/);
  const catalog = await read("../lib/catalog.ts");
  assert.equal(catalog.match(/\.is\("hidden_at", null\)/g)?.length, 2, "a hidden store's pages are not shown");
  assert.match(catalog, /row\.paused_until === "infinity"/);
  assert.match(await read("../app/components/StorePaused.tsx"), /end === "infinity"/);
});

test("the Verified badge, lost disputes, the Munshi note and lower ranking", async () => {
  const badge = await read("../app/components/VerifiedBadge.tsx");
  assert.match(badge, /<svg className="verified-star"/, "a gold star with a tick (SVG)");
  assert.match(badge, /fill="#e9b949"/);
  assert.match(badge, /<details className="verified-badge">/, "tap or click shows the text, no script");
  assert.match(badge, /This seller's identity has been checked by Munshi, and they have a strong record of delivered orders and positive ratings\. Verified sellers are reliable, but Munshi doesn't guarantee every order\.";/);
  assert.match(badge, /VERIFIED_PROTECTED_SENTENCE = "For full protection, choose Munshi Protected payment\."/);
  assert.match(badge, /protectedPayments = false/, "no Protected wording while protected payments are off");
  assert.match(badge, /if \(!verified\) return null;/);
  assert.match(await read("../app/store/[slug]/page.tsx"), /<VerifiedBadge verified=\{seller\.verified_badge\} protectedPayments=\{protectedOn\} \/>[\s\S]*"disputes"\} lost[\s\S]*No disputes lost[\s\S]*Munshi note:/);
  assert.match(await read("../app/products/[id]/page.tsx"), /<VerifiedBadge verified=\{product\.sellers\?\.verified_badge\} protectedPayments=\{protectedOn\} \/>/);
  assert.match(await read("../app/components/ProductCard.tsx"), /<VerifiedBadge verified=\{product\.sellers\.verified_badge\} compact \/>/);
  assert.match(await read("../app/stores/page.tsx"), /<VerifiedBadge verified=\{store\.seller\.verified_badge\} compact \/>/);
  const catalog = await read("../lib/catalog.ts");
  assert.match(catalog, /row\.verified_badge === true/);
  assert.match(catalog, /row\.search_penalty === true/);
  const P = (id, penalty, created) => ({ id, product_name: id, category: "Electronics", description: "", retail_price: 100, quantity: 1, image_urls: [], created_at: created,
    sellers: { id: "s-" + id, store_name: "S", ...(penalty ? { search_penalty: true } : {}) } });
  const list = [P("a", true, "2026-11-29"), P("b", false, "2026-11-01")];
  assert.deepEqual(model.filterProducts(list, {}).map((p) => p.id), ["b", "a"], "lower ranking after 2 lost disputes");
  assert.deepEqual(model.filterProducts(list, { sort: "price-asc" }).map((p) => p.id), ["a", "b"], "a price sort is the buyer's choice");
});

test("the store's Get verified page and the admin queue; business details only, never a document", async () => {
  const page = await read("../app/seller/dashboard/verified/page.tsx");
  assert.match(page, /dashboardPage<SellerTrust>\("seller\/verification"\)/);
  assert.match(page, /progress\.criteria\.map/);
  const trustText = await read("../lib/seller/trust.ts");
  for (const label of ["At least 7 delivered orders", "At least 90% positive ratings, from at least 5 ratings", "No order dispute lost in the last 90 days", "Store at least 30 days old", "Identity checked by Munshi"]) {
    assert.ok(trustText.includes(label), label);
  }
  const form = await read("../app/components/seller/VerificationForm.tsx");
  assert.doesNotMatch(form, /type="file"|cnic"|name="cnic|id_number/i, "no document field");
  assert.match(form, /Don&rsquo;t upload or type your CNIC/);
  const actions = await read("../app/seller/dashboard/actions.ts");
  assert.match(actions, /dashboardCall\("seller\/verification\/request"/);
  assert.match(await read("../app/seller/dashboard/layout.tsx"), /href="\/seller\/dashboard\/verified"/);
  const admin = await read("../app/admin/actions.ts");
  for (const path of ["trust/decide", "trust/badge", "trust/strike", "trust/review-done"]) assert.match(admin, new RegExp(`done\\("${path}"`), path);
  assert.match(admin, /against \? \{ against_store: true/);
  const queue = await read("../app/admin/trust/page.tsx");
  assert.match(queue, /Mark identity checked \(video call\)/);
  assert.match(queue, /Stores to review for removal/);
  assert.match(await read("../app/admin/sellers/[id]/page.tsx"), /<TrustPanel sellerId=\{seller\.id\} \/>/);
  const dispute = await read("../app/admin/disputes/[id]/page.tsx");
  assert.match(dispute, /name="against_store"/);
  assert.match(dispute, /addStrike\.bind/);
  assert.match(await read("../app/admin/layout.tsx"), /href="\/admin\/trust"/);
});

test("the direct-payment notice at checkout and on the order page; returns policy on store and product pages; the Protected fee on plans", async () => {
  const notice = await read("../app/components/DirectPaymentNotice.tsx");
  assert.match(notice, /"You're paying this seller directly\. Munshi records your order and helps resolve disputes, but can't refund payments made directly to the seller\."/);
  assert.doesNotMatch(notice, /Protected payment|Pay with Munshi Protected/, "no Protected option or wording");
  assert.match(await read("../app/components/CheckoutForm.tsx"), /<DirectPaymentNotice \/>/);
  assert.match(await read("../app/orders/[orderId]/page.tsx"), /<DirectPaymentNotice \/>/);
  const returns = await read("../app/components/ReturnsPolicy.tsx");
  assert.match(returns, /This store hasn&rsquo;t added a returns policy yet/);
  assert.match(returns, /Change-of-mind returns: accepted by this store\./);
  assert.match(returns, /Change-of-mind returns: not accepted by this store\./);
  assert.match(await read("../app/store/[slug]/page.tsx"), /<ReturnsPolicy policy=\{returns\} \/>/);
  assert.match(await read("../app/products/[id]/page.tsx"), /<ReturnsPolicy policy=\{returns\} summary/);
  const catalog = await read("../lib/catalog.ts");
  assert.match(catalog, /\.from\("store_faq"\)\s*\.select\("return_policy,change_of_mind_returns"\)/, "public columns only");
  assert.match(await read("../app/components/seller/FaqForm.tsx"), /name="change_of_mind_returns"/);
  assert.match(await read("../app/seller/dashboard/actions.ts"), /change_of_mind_returns: field\(form, "change_of_mind_returns"\) === "on"/);
  assert.match(await read("../app/admin/plans/page.tsx"), /name="protected_fee_rate"/);
  assert.match(await read("../app/admin/actions.ts"), /payload\.protected_fee_rate = prot === "" \? null : Number\(prot\) \/ 100;/);
});

test("Munshi Protected shows only with the switch on; checkout, orders, returns and admin queues", async () => {
  const catalog = await read("../lib/catalog.ts");
  assert.match(catalog, /from\("marketplace_settings"\)\.select\("protected_payments_enabled"\)/, "the switch column only");
  assert.match(catalog, /const gateSeller = \(on: boolean\)/);
  assert.equal(catalog.match(/gateProduct\(await getProtectedSwitch\(\)\)/g)?.length, 3, "every product read is gated");
  assert.equal(catalog.match(/gateSeller\(await getProtectedSwitch\(\)\)/g)?.length, 4, "every store read is gated");
  const text = await read("../lib/protected.ts");
  assert.match(text, /"Pay through Munshi and your payment is held until 3 days after delivery\. Something wrong\? Request a return within 3 days of delivery and get your refund through Munshi\."/);
  const badge = await read("../app/components/ProtectedBadge.tsx");
  assert.match(badge, /Protected by Munshi/);
  assert.match(badge, /if \(!on\) return null;/);
  assert.match(await read("../app/store/[slug]/page.tsx"), /<ProtectionPanel on=\{seller\.protected_enabled\} \/>/);
  assert.match(await read("../app/store/[slug]/page.tsx"), /protectedPayments=\{protectedOn\}/, "the Verified sentence about Protected only with the switch on");
  assert.match(await read("../app/components/ProductCard.tsx"), /<ProtectedBadge on=\{product\.sellers\.protected_enabled\} compact \/>/);
  const checkout = await read("../app/components/CheckoutForm.tsx");
  assert.match(checkout, /store\.protected \? \([\s\S]*<ProtectionPanel on \/>[\s\S]*\) : <DirectPaymentNotice \/>/);
  const order = await read("../app/orders/[orderId]/page.tsx");
  assert.match(order, /isProtected \? null : <DirectPaymentNotice \/>/);
  assert.match(order, /Payment under review\./);
  assert.match(order, /<Returns role="buyer"/);
  const returns = await read("../app/components/orders/Returns.tsx");
  assert.match(returns, /Request a return/);
  assert.match(returns, /max=\{5\}/);
  assert.match(returns, /r !== "change_of_mind" \|\| changeOfMind/);
  const store = await read("../app/seller/dashboard/orders/[orderId]/page.tsx");
  assert.match(store, /!isProtected && order\.payment_method === "manual_transfer"/, "the store never sees a Protected order's proofs or payment actions");
  assert.match(await read("../app/components/seller/OrderActions.tsx"), /courierOnly=\{protectedOrder\}/);
  assert.match(await read("../app/seller/dashboard/protected/page.tsx"), /You can turn it off when no Protected order is still waiting/);
  assert.match(await read("../app/components/seller/ProtectedForms.tsx"), /name="accept_terms" required/);
  const admin = await read("../app/admin/actions.ts");
  for (const path of ["protected/settings/update", "protected/confirm", "protected/reject-proof", "protected/refund", "protected/return/decide"]) assert.ok(admin.includes(`done("${path}"`), path);
  assert.match(await read("../app/admin/protected/payments/page.tsx"), /Confirm payment received/);
  assert.match(await read("../app/components/admin/ProtectedOrderPanel.tsx"), /Money trail/);
  assert.doesNotMatch(await read("../app/components/seller/ProtectedForms.tsx"), /defaultValue=\{data\.payout/, "the full payout number is never sent back to the page");
});

test("payouts due, the ledger with reconciliation, the payout day, and the store's Payments tab", async () => {
  const admin = await read("../app/admin/actions.ts");
  for (const path of ["protected/payouts/generate", "protected/payout/paid", "protected/payout/cancel"]) assert.ok(admin.includes(`done("${path}"`), path);
  assert.match(admin, /payout_day: Number\(text\(form, "payout_day", 2\) \|\| 1\)/);
  assert.match(await read("../app/admin/protected/payouts/[id]/page.tsx"), /Mark paid[\s\S]*name="reference" required/);
  const ledger = await read("../app/admin/protected/ledger/page.tsx");
  assert.match(ledger, /Received \{rupees\(t\.received\)\} = released/);
  assert.match(ledger, /Balanced\./);
  const settings = await read("../app/admin/protected/page.tsx");
  for (const queue of ["Payments to confirm", "Returns and refunds", "Payouts due", "Verification requests"]) assert.ok(settings.includes(queue), queue);
  const payments = await read("../app/seller/dashboard/payments/page.tsx");
  assert.match(payments, /protectedShown && s \?/, "the Munshi Protected figures only while it is offered");
  for (const label of ["Held by Munshi (return window)", "Ready for the next payout", "Paid to you", "Protected fees deducted", "Refunded to buyers"]) assert.ok(payments.includes(label), label);
  assert.match(payments, /protectedShown \? "" : " Munshi never collects or holds buyers’ money\."/);
  assert.doesNotMatch(payments, /account_number/, "the store never sees its full payout number again");
});

test("short links /g/<code>-<letter> resolve through the catalogue service, never an open redirect", async () => {
  const route = await read("../app/g/[code]/route.ts");
  assert.match(route, /resolveShortLink\(code, await requestIp\(\)\)/);
  assert.match(route, /"Referrer-Policy", "no-referrer"/);
  const traffic = await read("../lib/traffic.ts");
  assert.match(traffic, /if \(!\/\^\[A-Za-z0-9\]\{7\}\(\?:-\[a-z\]\)\?\$\/\.test\(code\)\) return "\/konnect";/);
  assert.match(traffic, /url\.protocol === "https:" \? url\.href : "\/konnect"/);
  assert.match(traffic, /return `\/products\/\$\{r\.product_id\}\?ref=wa`/);
  assert.match(traffic, /gone: "1"/);
  assert.match(await read("../app/konnect/page.tsx"), /That product is no longer listed\. Here are similar products\./);
});

test("the admin's WhatsApp limits and featured stores; a very small Featured tag on Konnect and Munshi Mart stores", async () => {
  const admin = await read("../app/admin/actions.ts");
  assert.ok(admin.includes('done("search/update"'));
  assert.ok(admin.includes('done("search/featured"'));
  const page = await read("../app/admin/search/page.tsx");
  for (const name of ["wa_munshi_personal", "wa_external_personal", "wa_munshi_group", "wa_external_group"]) assert.ok(page.includes(`name="${name}"`), name);
  assert.match(page, /name="rank" type="number" min=\{1\} max=\{99\}/);
  assert.match(page, /name="until" type="date"/, "an optional end date");
  assert.match(await read("../app/admin/layout.tsx"), /href="\/admin\/search"/);
  const featured = await read("../lib/catalog-model.ts");
  assert.match(featured, /row\.search_penalty !== true/);
  assert.match(featured, /row\.paused_until === "infinity"/);
  assert.match(await read("../app/components/FeaturedTag.tsx"), /if \(!on\) return null;/);
  assert.match(await read("../app/konnect/page.tsx"), /<FeaturedTag on=\{group\.featured\} \/>/);
  assert.match(await read("../app/konnect/page.tsx"), /<FeaturedTag on=\{p\.featured\} \/>/);
  assert.match(await read("../app/stores/page.tsx"), /<FeaturedTag on=\{store\.seller\.featured\} \/>/);
  assert.match(await read("../app/store/[slug]/page.tsx"), /<FeaturedTag on=\{seller\.featured\} \/>/);
  assert.match(await read("../lib/catalog.ts"), /isFeatured\(row, Date\.now\(\)\) \? \{ featured: true \}/);
});

test("/k/<code> opens Konnect with the WhatsApp search's saved list; expired lists search again", async () => {
  const route = await read("../app/k/[code]/route.ts");
  assert.match(route, /\/\^\[A-Za-z0-9\]\{7\}\$\/\.test\(code\) \? `\/konnect\?v=\$\{code\}` : "\/konnect"/);
  const page = await read("../app/konnect/page.tsx");
  assert.match(page, /callAccounts<[^>]+>\("konnect\/snapshot", \{ code: v \}\)/);
  assert.match(page, /!saved && q\.length >= 2 \? requestIp\(\)/, "a saved list is shown, not searched again");
  assert.match(page, /\{saved \? <SavedSearch saved=\{saved\} \/> : null\}/);
  const saved = await read("../app/components/SavedSearch.tsx");
  assert.match(saved, /href=\{`\/g\/\$\{p\.code\}-k`\}/, "store links counted as Konnect");
  assert.match(saved, /Labels match your WhatsApp message/);
  assert.match(saved, /<FeaturedTag on=\{p\.featured\} \/>/);
});
