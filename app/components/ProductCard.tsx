"use client";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "../context/CartContext";
import { formatPrice, sellerHref, type Product } from "../../lib/catalog-model";
import ProductImage from "./ProductImage";
import Icon from "./Icon";
import SaveButton from "./SaveButton";
import { RatingBadge } from "./Stars";
import VerifiedBadge from "./VerifiedBadge";
import ProtectedBadge from "./ProtectedBadge";
import SaleTag from "./SaleTag";
import SaleCountdown from "./SaleCountdown";
import { endsSoon } from "../../lib/sale-text";
export type { Product } from "../../lib/catalog-model";
export default function ProductCard({
  product,
}: {
  product: Product;
  animationDelay?: number;
}) {
  const { addProduct, hydrated } = useCart();
  const [adding, setAdding] = useState(false);
  const unavailable = product.quantity === 0 || product.retail_price === null;
  // The sale from the database's price function; a bulk offer shows only its tag.
  const sale = product.sale || null;
  const discounted = sale && sale.type !== "bulk" ? sale : null;
  return (
    <article className="product-card" data-product-id={product.id}>
      <SaveButton product={product} compact />
      <Link
        href={`/products/${product.id}`}
        className="product-image-link"
        aria-label={`View ${product.product_name}`}
      >
        <ProductImage src={product.image_urls[0]} alt={product.product_name} small />
        {sale ? <SaleTag label={sale.label} className="card-sale-tag" /> : null}
        <span className={`product-category${sale ? " below-sale" : ""}`}>{product.category}</span>
        {product.quantity === 0 && (
          <span className="stock-overlay">Sold out</span>
        )}
      </Link>
      <div className="product-card-body">
        <div className="product-seller">
          {product.sellers ? (
            <Link href={sellerHref(product.sellers.id, product.sellers.store_slug)}>
              <Icon name="store" size={13} />
              {product.sellers.store_name}
              <VerifiedBadge verified={product.sellers.verified_badge} compact />
              <ProtectedBadge on={product.sellers.protected_enabled} compact />
            </Link>
          ) : (
            <span>Independent seller</span>
          )}
        </div>
        <h3>
          <Link href={`/products/${product.id}`}>{product.product_name}</Link>
        </h3>
        <div className="product-card-bottom">
          <div>
            <p className="product-price">
              {discounted ? (
                <>
                  <span className="sale-price">{formatPrice(discounted.sale_price)}</span>
                  {discounted.was_price ? <s className="was-price" aria-label={`was ${formatPrice(discounted.was_price)}`}>{formatPrice(discounted.was_price)}</s> : null}
                </>
              ) : formatPrice(product.retail_price)}
            </p>
            {sale && endsSoon(sale.ends_at) ? <SaleCountdown endsAt={sale.ends_at} /> : null}
            {product.rating ? <RatingBadge average={product.rating.average} count={product.rating.count} /> : null}
            <span className="stock-note">
              {product.quantity === null
                ? "Ask about availability"
                : product.quantity === 0
                  ? "Currently unavailable"
                  : product.quantity <= 5
                    ? `Only ${product.quantity} left`
                    : "In stock"}
            </span>
          </div>
          <button
            className="add-to-bag"
            disabled={unavailable || !hydrated}
            aria-label={`Add ${product.product_name} to cart`}
            onClick={() => {
              if (product.retail_price === null) return;
              addProduct(product);
              setAdding(true);
              setTimeout(() => setAdding(false), 1200);
            }}
          >
            <Icon name={adding ? "check" : "plus"} size={20} />
          </button>
        </div>
      </div>
    </article>
  );
}
