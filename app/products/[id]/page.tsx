import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { countProductView } from "../../../lib/seller/views";
import { shouldRecord } from "../../../lib/traffic";
import { requestIp } from "../../../lib/traffic";
import type { Metadata } from "next";
import { getProduct, getProducts, getReturnPolicy, getProtectedSwitch } from "../../../lib/catalog";
import {
  formatPrice,
  relatedProducts,
  sellerHref,
} from "../../../lib/catalog-model";
import { placeProduct } from "../../../lib/taxonomy";
import { pageMeta, productDescription, productTitle } from "../../../lib/seo";
import { cardPrice } from "../../../lib/sale-model";
import StructuredData, {
  productSchema,
  breadcrumbSchema,
} from "../../components/StructuredData";
import ProductGrid from "../../components/ProductGrid";
import SellerBadge from "../../components/SellerBadge";
import ProductGallery from "../../components/ProductGallery";
import Icon from "../../components/Icon";
import ProductActions from "../../components/ProductActions";
import ProductSaleBox from "../../components/ProductSaleBox";
import CatalogError from "../../components/CatalogError";
import AskQuestion from "../../components/AskQuestion";
import { currentAccount } from "../../../lib/accounts/session";
import { SITE_URL } from "../../../lib/brand";
import { getProductReviews } from "../../../lib/reviews";
import ShareButton from "../../components/ShareButton";
import StorePaused from "../../components/StorePaused";
import VerifiedBadge from "../../components/VerifiedBadge";
import ProtectedBadge, { ProtectionPanel } from "../../components/ProtectedBadge";
import ReturnsPolicy from "../../components/ReturnsPolicy";
import Stars from "../../components/Stars";
import ReviewList from "../../components/ReviewList";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { data } = await getProduct(id);
  if (!data) return { title: "Product not found", robots: { index: false, follow: true } };
  // "<product> price in Pakistan | Munshi Mart"; the description leads with the price and the store (lib/seo.ts).
  const meta = pageMeta({ path: `/products/${data.id}`, title: productTitle(data.product_name), description: productDescription(data) });
  return {
    ...meta,
    openGraph: { ...meta.openGraph, ...(data.image_urls.length ? { images: [data.image_urls[0]] } : {}) },
    twitter: { ...meta.twitter, description: `${formatPrice(cardPrice(data.retail_price, data.sale))} on Munshi Mart` },
  };
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ref?: string | string[] }>;
}) {
  const { id } = await params;
  const shared = (await searchParams).ref === "share";
  const result = await getProduct(id);
  if (result.error)
    return (
      <div className="container section">
        <CatalogError
          message={result.error}
          retryHref={`/products/${encodeURIComponent(id)}`}
        />
      </div>
    );
  if (!result.data) notFound();
  // Seller dashboard view count: product id only, after the page is sent.
  const viewed = result.data.id;
  const [ip, account] = await Promise.all([requestIp(), currentAccount()]);
  if (await shouldRecord(ip)) after(() => countProductView(viewed, ip, shared ? "share" : null));
  const product = result.data;
  // Same store, plus similar items from other stores so a buyer can compare.
  const [storeItems, catalogue, reviews, returns, protectedOn] = await Promise.all([
    product.sellers ? getProducts(product.seller_id) : { data: [], error: null },
    getProducts(),
    getProductReviews(product.id, 10),
    product.sellers ? getReturnPolicy(product.seller_id) : null,
    getProtectedSwitch(),
  ]);
  const related = storeItems.data.filter((p) => p.id !== id).slice(0, 4);
  const similar = relatedProducts(product, catalogue.data, 4);
  const placed = placeProduct(product);
  return (
    <div className="container detail-page">
      <StructuredData data={productSchema(product)} />
      <StructuredData
        data={breadcrumbSchema([
          { name: "Marketplace", path: "/products" },
          { name: placed.family.name, path: `/products?family=${placed.family.slug}` },
          { name: product.product_name, path: `/products/${product.id}` },
        ])}
      />
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/products">Marketplace</Link>
        <span>/</span>
        <Link href={`/products?family=${placed.family.slug}`}>
          {placed.family.name}
        </Link>
        <span>/</span>
        <Link
          href={`/products?family=${placed.family.slug}&sub=${encodeURIComponent(placed.subcategory)}`}
        >
          {placed.subcategory}
        </Link>
        <span>/</span>
        <span>{product.product_name}</span>
      </nav>
      <div className="product-detail-grid">
        <ProductGallery
          images={product.image_urls}
          name={product.product_name}
        />
        <section className="product-info">
          <Link
            className="eyebrow"
            href={`/products?family=${placed.family.slug}&sub=${encodeURIComponent(placed.subcategory)}`}
          >
            {placed.subcategory}
          </Link>
          <h1>{product.product_name}</h1>
          {product.sellers ? (
            <SellerBadge
              sellerId={product.sellers.id}
              storeSlug={product.sellers.store_slug}
              storeName={product.sellers.store_name}
              logoUrl={product.sellers.avatar_url}
            />
          ) : (
            <p className="muted">Store details unavailable</p>
          )}
          <VerifiedBadge verified={product.sellers?.verified_badge} protectedPayments={protectedOn} />
          <ProtectedBadge on={product.sellers?.protected_enabled} />
          {/* A product on sale shows its sale box instead of the plain price. */}
          {product.sale ? <ProductSaleBox sale={product.sale} price={product.retail_price} /> : <p className="detail-price">{formatPrice(product.retail_price)}</p>}
          {product.rating ? (
            <p className="product-rating">
              <Stars value={product.rating.average} /> {product.rating.average.toFixed(1)} · <a href="#reviews">{product.rating.count} {product.rating.count === 1 ? "rating" : "ratings"}</a>
            </p>
          ) : null}
          <p
            className={`availability ${product.quantity === 0 ? "unavailable" : ""}`}
          >
            <span className="status-dot" />
            {product.quantity === null
              ? "Contact us to confirm availability"
              : product.quantity === 0
                ? "Currently out of stock"
                : `${product.quantity} available`}
          </p>
          <div className="product-description">
            <h2>A closer look</h2>
            <p>
              {product.description ||
                "The seller hasn’t added a description yet. Ask about this product below."}
            </p>
          </div>
          <StorePaused until={product.sellers?.paused_until} />
          <ProductActions product={product} />
          <ProtectionPanel on={product.sellers?.protected_enabled} />
          {product.sellers ? <ReturnsPolicy policy={returns} summary storeHref={sellerHref(product.sellers.id, product.sellers.store_slug)} /> : null}
          <ShareButton
            url={`${SITE_URL.replace(/\/$/, "")}/products/${product.id}`}
            title={product.product_name}
            text={`${product.product_name}, ${formatPrice(product.retail_price)} on Munshi Mart${product.sellers ? ` from ${product.sellers.store_name}` : ""}`}
          />
          {product.sellers ? <AskQuestion productId={product.id} signedIn={Boolean(account)} /> : null}
          <p className="detail-note">
            Listed by an independent seller. Confirm availability and purchase
            details before ordering.
          </p>
        </section>
      </div>
      <section className="section product-reviews" id="reviews" aria-labelledby="product-reviews-title">
        <h2 id="product-reviews-title">Reviews{product.rating ? ` (${product.rating.count})` : ""}</h2>
        {product.rating ? (
          <p className="rating-average"><Stars value={product.rating.average} size={18} /> {product.rating.average.toFixed(1)} out of 5</p>
        ) : null}
        <ReviewList reviews={reviews} empty="No reviews yet. Buyers can review a product after their order is delivered." />
      </section>
      {related.length > 0 && (
        <section className="section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">THERE’S MORE TO DISCOVER</p>
              <h2>More from this store.</h2>
            </div>
            {product.sellers && (
              <Link className="text-link" href={sellerHref(product.sellers.id, product.sellers.store_slug)}>
                Visit the store <Icon name="arrow" size={17} />
              </Link>
            )}
          </div>
          <ProductGrid products={related} />
        </section>
      )}
      {similar.length > 0 && (
        <section className="section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">COMPARE BEFORE YOU MESSAGE</p>
              <h2>Similar, from other stores.</h2>
            </div>
            <Link
              className="text-link"
              href={`/products?family=${placed.family.slug}&sub=${encodeURIComponent(placed.subcategory)}`}
            >
              See all {placed.subcategory} <Icon name="arrow" size={17} />
            </Link>
          </div>
          <ProductGrid products={similar} />
        </section>
      )}
    </div>
  );
}
