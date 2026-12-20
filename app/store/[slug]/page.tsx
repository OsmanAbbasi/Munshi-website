import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";
import { getDescriptionMatches, getProducts, getSellerBySlug, getReturnPolicy, getProtectedSwitch } from "../../../lib/catalog";
import { sellerHref, firstParam, type SearchParams } from "../../../lib/catalog-model";
import { placeProduct } from "../../../lib/taxonomy";
import { SITE_URL } from "../../../lib/brand";
import { callAccounts } from "../../../lib/accounts/service";
import { requestIp, shouldRecord } from "../../../lib/traffic";
import { getStoreRating, getStoreReviews, NEW_SELLER_BELOW } from "../../../lib/reviews";
import StructuredData, { storeSchema, breadcrumbSchema } from "../../components/StructuredData";
import ProductsContent from "../../products/ProductsContent";
import CatalogError from "../../components/CatalogError";
import AskMunshi from "../../components/AskMunshi";
import StoreLogo from "../../components/StoreLogo";
import SaleTag from "../../components/SaleTag";
import { ribbonText, storeSale } from "../../../lib/sale-model";
import ShareButton from "../../components/ShareButton";
import StorePaused from "../../components/StorePaused";
import VerifiedBadge from "../../components/VerifiedBadge";
import ProtectedBadge, { ProtectionPanel } from "../../components/ProtectedBadge";
import ReturnsPolicy from "../../components/ReturnsPolicy";
import FeaturedTag from "../../components/FeaturedTag";
import Stars from "../../components/Stars";
import ReviewList, { RatingSummary } from "../../components/ReviewList";

export const dynamic = "force-dynamic";

// A store's public page at its readable link. An
// earlier link of the store redirects here (308, permanent); /seller/<id> redirects here too.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const found = await getSellerBySlug(slug);
  const seller = found.data?.seller;
  if (!seller) return { title: "Store not found" };
  const [products, rating] = await Promise.all([getProducts(seller.id), getStoreRating(seller.id)]);
  const count = products.data.length;
  const departments = [...new Set(products.data.map((p) => placeProduct(p).family.name))].slice(0, 3);
  const where = seller.city ? ` in ${seller.city}` : "";
  const stars = rating && rating.count >= NEW_SELLER_BELOW ? ` Rated ${rating.average.toFixed(1)}/5 by ${rating.count} buyers.` : "";
  const description = `${seller.store_name}${where}: ${count} active ${count === 1 ? "listing" : "listings"}${departments.length ? ` across ${departments.join(", ")}` : ""}.${stars} Shop on Munshi Mart; questions and orders go through Munshi on WhatsApp.`;
  const path = sellerHref(seller.id, seller.store_slug);
  const ogTitle = `${seller.store_name}${seller.city ? ` · ${seller.city}` : ""}`;
  return {
    title: seller.store_name,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", title: ogTitle, description: `Shop on Munshi Mart. ${count} active ${count === 1 ? "listing" : "listings"}.${stars}`, url: path, siteName: "Munshi Mart" },
    twitter: { card: "summary_large_image", title: ogTitle, description: `Shop on Munshi Mart.${stars}` },
  };
}

function brandMock() {
  const svg = (w: number, h: number, ground: string, text: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${ground}"/><circle cx="${w * 0.8}" cy="${h * 0.5}" r="${h * 0.4}" fill="#f2d34f" fill-opacity="0.35"/><text x="${w * 0.06}" y="${h * 0.62}" font-family="Segoe UI, Arial" font-weight="700" font-size="${h * 0.22}" fill="#f2d34f">${text}</text></svg>`)}`;
  return { avatar_url: svg(512, 512, "#123e31", "MOCK"), cover_url: svg(1600, 400, "#205540", "MOCK COVER") };
}

export default async function StorePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }) {
  const [{ slug }, filters] = await Promise.all([params, searchParams]);
  const found = await getSellerBySlug(slug);
  if (found.error)
    return (
      <div className="container section">
        <CatalogError message={found.error} retryHref={`/store/${encodeURIComponent(slug)}`} />
      </div>
    );
  if (!found.data) notFound();
  const { seller: found_seller, moved } = found.data;
  // Development only (`?brand_mock=1`): a labelled mock logo and cover for screenshots; ignored on the live site.
  const seller = process.env.NODE_ENV === "development" && firstParam(filters.brand_mock) === "1" ? { ...found_seller, ...brandMock() } : found_seller;
  const path = sellerHref(seller.id, seller.store_slug);
  if (moved) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (firstParam(value)) query.set(key, firstParam(value));
    permanentRedirect(`${path}${query.size ? `?${query}` : ""}`);
  }
  // A visit from a shared link is counted (web_mart, source share), after the page is sent.
  if (firstParam(filters.ref) === "share") {
    const ip = await requestIp();
    if (await shouldRecord(ip)) after(() => callAccounts("analytics/store-view", { seller_id: seller.id, ref: "share", ip }).catch(() => undefined));
  }
  const search = firstParam(filters.search).trim();
  const [products, rating, reviews, returns, protectedOn, matches] = await Promise.all([getProducts(seller.id), getStoreRating(seller.id), getStoreReviews(seller.id, 10), getReturnPolicy(seller.id), getProtectedSwitch(),
    search ? getDescriptionMatches(search, seller.id) : undefined]);
  const departments = [...new Set(products.data.map((p) => placeProduct(p).family.name))];
  const url = `${SITE_URL.replace(/\/$/, "")}${path}`;
  return (
    <>
      <StructuredData data={storeSchema(seller, products.data.length, path)} />
      <StructuredData data={breadcrumbSchema([{ name: "Stores", path: "/stores" }, { name: seller.store_name, path }])} />
      <section className={`store-banner${seller.cover_url ? " has-cover" : ""}`}>
        {/* The store's cover behind the header, under a dark overlay so the text stays readable. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- stored at 1600 x 400 WebP */}
        {seller.cover_url ? <img className="store-cover" src={seller.cover_url} alt="" fetchPriority="high" decoding="async" /> : null}
        <div className="container">
          <Link href="/stores" className="breadcrumb">Marketplace / Browse stores</Link>
          <div className="store-profile">
            <span className="store-avatar">
              <StoreLogo name={seller.store_name} src={seller.avatar_url} size={88} />
            </span>
            <div>
              <p className="eyebrow">AN INDEPENDENT STORE ON MUNSHI MART{seller.city ? ` · ${seller.city.toUpperCase()}` : ""}</p>
              <h1>{seller.store_name}</h1>
              <VerifiedBadge verified={seller.verified_badge} protectedPayments={protectedOn} />
              <ProtectedBadge on={seller.protected_enabled} />
              <FeaturedTag on={seller.featured} />
              <p>
                {products.data.length > 0
                  ? `${products.data.length} active ${products.data.length === 1 ? "listing" : "listings"}${departments.length ? ` · ${departments.slice(0, 3).join(" · ")}` : ""}`
                  : "This store has no active listings right now."}
              </p>
              <p className="store-rating-line">
                {rating && rating.count >= NEW_SELLER_BELOW ? (
                  <>
                    <strong>{rating.positivePct}% positive</strong> <Stars value={rating.average} /> {rating.average.toFixed(1)} · <a href="#reviews">{rating.count} ratings</a>
                  </>
                ) : (
                  <span className="rating-new">New seller</span>
                )}
                {" · "}
                <span className="disputes-lost">
                  {seller.disputes_lost ? `${seller.disputes_lost} ${seller.disputes_lost === 1 ? "dispute" : "disputes"} lost` : "No disputes lost"}
                </span>
              </p>
              {seller.munshi_note ? <p className="munshi-note" role="note"><strong>Munshi note:</strong> {seller.munshi_note}</p> : null}
            </div>
          </div>
          {/* The store's sale ribbon (its biggest discount, or its bulk offer, and when it ends). */}
          {(() => {
            const onSale = storeSale(products.data.map((p) => p.sale));
            return onSale ? <p className="store-sale-ribbon"><SaleTag label="Sale" /> {ribbonText(onSale)}</p> : null;
          })()}
          <StorePaused until={seller.paused_until} />
          <ProtectionPanel on={seller.protected_enabled} />
          <ReturnsPolicy policy={returns} />
          <div className="store-actions">
            <AskMunshi store={seller} />
            <ShareButton url={url} title={seller.store_name} text={`${seller.store_name} on Munshi Mart${seller.city ? ` (${seller.city})` : ""}: shop here, questions and orders through Munshi.`} label="Share store" />
          </div>
        </div>
      </section>
      <ProductsContent products={products.data} error={products.error} params={filters} basePath={path} store descriptionMatches={matches} />
      <section className="container section store-reviews" id="reviews" aria-label="Ratings and reviews">
        <RatingSummary rating={rating} />
        <ReviewList reviews={reviews} empty="No reviews yet. Buyers can rate a store after their order is delivered." />
      </section>
    </>
  );
}
