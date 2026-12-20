"use client";
import { useEffect, useState } from "react";
import { quoteLine } from "../sale-actions";
import type { LinePrice } from "../../lib/sale-model";
import { useCart } from "../context/CartContext";
import { formatPrice, type Product } from "../../lib/catalog-model";
import Icon from "./Icon";
import SaveButton from "./SaveButton";
import AskMunshi from "./AskMunshi";
export default function ProductActions({ product }: { product: Product }) {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const { addProduct, hydrated } = useCart();
  const unavailable = product.quantity === 0 || product.retail_price === null;
  // The price for this quantity. A sale's piece price comes with the product; a bulk offer's price for
  // the quantity is asked from the server (the database's price function) once the minimum is reached.
  const sale = product.sale || null;
  const bulk = sale?.type === "bulk" && sale.bulk_min_qty ? sale : null;
  const [line, setLine] = useState<{ quantity: number; price: LinePrice } | null>(null);
  useEffect(() => {
    if (!bulk || quantity < (bulk.bulk_min_qty || 0)) return;
    let current = true;
    void quoteLine(product.id, quantity).then((price) => { if (current && price) setLine({ quantity, price }); });
    return () => { current = false; };
  }, [bulk, quantity, product.id]);
  const unit = line && line.quantity === quantity ? line.price.unit_price_paid : sale && sale.type !== "bulk" ? sale.sale_price : product.retail_price;
  const saving = line && line.quantity === quantity && product.retail_price !== null ? (product.retail_price - line.price.unit_price_paid) * quantity : 0;
  return (
    <div className="product-actions">
      {!unavailable && (
        <label className="quantity-label">
          Quantity
          <input
            type="number"
            min={1}
            max={product.quantity ?? undefined}
            value={quantity}
            onChange={(event) =>
              setQuantity(
                Math.max(
                  1,
                  Math.min(
                    product.quantity ?? 999,
                    Math.floor(Number(event.target.value)) || 1,
                  ),
                ),
              )
            }
          />
        </label>
      )}
      <button
        className="btn btn-primary btn-lg"
        disabled={unavailable || !hydrated}
        onClick={() => {
          if (product.retail_price === null) return;
          addProduct(product, quantity);
          setAdded(true);
          setTimeout(() => setAdded(false), 1200);
        }}
      >
        <Icon name={added ? "check" : "bag"} />
        {added
          ? "Added to your bag"
          : unavailable
            ? product.quantity === 0
              ? "Out of stock"
              : "Price on request"
            : `Add to bag · ${formatPrice(unit === null ? null : unit * quantity)}`}
      </button>
      {saving > 0 ? <p className="bulk-saving" role="status">You save {formatPrice(saving)} with the bulk offer</p> : null}
      <SaveButton product={product} />
      <AskMunshi product={product} />
    </div>
  );
}
