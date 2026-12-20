// "20% off", "Rs. 500 off", "Sale" or "Buy 3+, save 10%". The sale colour is used only for
// sale tags, countdowns, the "Sale on" pill and the Deals chip. `label` wins.
import { saleTagText, type SaleTagInput } from "../../lib/sale-text";

export default function SaleTag({ label, className, ...sale }: SaleTagInput & { label?: string | null; className?: string }) {
  const text = label?.trim() || saleTagText(sale);
  return <span className={`sale-tag${className ? ` ${className}` : ""}`}>{text}</span>;
}
