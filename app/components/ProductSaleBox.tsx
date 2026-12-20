// The product page's sale: the sale price and the crossed-out "was" price, the tag, when it ends (a
// countdown under 48 hours) and the sale's name. A bulk offer: "Buy 3 or more and save 10%" (the saving shows in the
// quantity box once it reaches the minimum). Prices come from the database.
import { formatPrice } from "../../lib/catalog-model";
import { saleEndText } from "../../lib/sale-model";
import type { ProductSale } from "../../lib/sale-model";
import { endsSoon } from "../../lib/sale-text";
import SaleTag from "./SaleTag";
import SaleCountdown from "./SaleCountdown";

export default function ProductSaleBox({ sale, price }: { sale: ProductSale; price: number | null }) {
  const bulk = sale.type === "bulk";
  return (
    <div className="product-sale-box">
      <div className="sale-prices">
        <SaleTag label={sale.label} />
        <strong>{formatPrice(bulk ? price : sale.sale_price)}</strong>
        {!bulk && sale.was_price ? <s className="was-price" aria-label={`was ${formatPrice(sale.was_price)}`}>{formatPrice(sale.was_price)}</s> : null}
      </div>
      {bulk && sale.bulk_min_qty && sale.bulk_percent ? <p className="bulk-saving">Buy {sale.bulk_min_qty} or more and save {sale.bulk_percent}%</p> : null}
      <p className="sale-meta">
        {endsSoon(sale.ends_at) ? <SaleCountdown endsAt={sale.ends_at} /> : null}
        <span>Sale ends {saleEndText(sale.ends_at)}{sale.name ? ` · ${sale.name}` : ""}</span>
      </p>
    </div>
  );
}
