"use server";
// A product line's price for a quantity, from the database's price function (munshi_quote_items), for
// the product page's bulk-offer saving. The browser never works out a sale price.
import { getProduct } from "../lib/catalog";
import { linePrices } from "../lib/sales";
import type { LinePrice } from "../lib/sale-model";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function quoteLine(productId: string, quantity: number): Promise<LinePrice | null> {
  if (!UUID.test(String(productId)) || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) return null;
  // Development mock (MUNSHI_SALE_MOCK=1): the mock bulk offer's price, worked out on this server for screenshots only.
  if (process.env.NODE_ENV === "development" && process.env.MUNSHI_SALE_MOCK === "1") {
    const { data } = await getProduct(productId);
    const sale = data?.sale;
    if (!data?.retail_price || !sale) return null;
    const paid = sale.type === "bulk" ? (quantity >= (sale.bulk_min_qty || 99) ? Math.round(data.retail_price * (100 - (sale.bulk_percent || 0)) / 100) : data.retail_price) : sale.sale_price;
    return { unit_price_original: data.retail_price, unit_price_paid: paid, label: sale.label, bulk_min_qty: sale.bulk_min_qty };
  }
  return (await linePrices([{ product_id: productId, quantity }]))[productId] || null;
}
