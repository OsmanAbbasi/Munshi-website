// Words for sale tags, sale countdowns and store monograms. Pure, for the server and the
// browser. Prices and discounts themselves always come from the database;
// these helpers only put the figures it returns into words.

export type SaleKind = "percent" | "amount" | "fixed_price" | "bulk";
export type SaleTagInput = {
  kind?: SaleKind | null;
  /** Whole percent off against the "was" price; null when there is no "was" price (rule 7). */
  percentOff?: number | null;
  /** Rupees off, for amount-off sales with a "was" price. */
  amountOff?: number | null;
  bulkMinQty?: number | null;
  bulkPercent?: number | null;
};

const TIME_ZONE = "Asia/Karachi";
const HOUR = 3_600_000;

const whole = (value: number | null | undefined) => (typeof value === "number" && Number.isFinite(value) ? Math.floor(value) : 0);

/** "20% off", "Rs. 500 off", "Buy 3+, save 10%" or "Sale". */
export function saleTagText(sale: SaleTagInput): string {
  const bulkQty = whole(sale.bulkMinQty);
  const bulkPercent = whole(sale.bulkPercent);
  if (sale.kind === "bulk") return bulkQty >= 2 && bulkPercent >= 1 ? `Buy ${bulkQty}+, save ${bulkPercent}%` : "Sale";
  const percent = whole(sale.percentOff);
  const amount = whole(sale.amountOff);
  if (sale.kind === "amount" && amount >= 1 && percent >= 1) return `Rs. ${amount.toLocaleString("en-PK")} off`;
  if (percent >= 1) return `${percent}% off`;
  return "Sale";
}

/** Whether a countdown ("Ends in …") rather than a date is shown: less than 48 hours left. */
export const endsSoon = (endsAt: string | Date, now: number = Date.now()) => {
  const left = new Date(endsAt).getTime() - now;
  return left > 0 && left < 48 * HOUR;
};

/** "Ends in 1d 6h" (under 48 hours), otherwise "Ends 18 Dec"; "Ended" once past. Pakistan time. */
export function countdownText(endsAt: string | Date, now: number = Date.now()): string {
  const end = new Date(endsAt).getTime();
  if (!Number.isFinite(end)) return "";
  const left = end - now;
  if (left <= 0) return "Ended";
  if (left < 48 * HOUR) {
    const minutes = Math.max(1, Math.floor(left / 60_000));
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    const mins = minutes % 60;
    if (days) return `Ends in ${days}d ${hours}h`;
    if (hours) return `Ends in ${hours}h ${mins}m`;
    return `Ends in ${mins}m`;
  }
  return `Ends ${new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, day: "numeric", month: "short" }).format(end)}`;
}

/** Up to 2 initials for a store without a logo: "Daddu Charger" → "DC", "allrc" → "A". Empty when none. */
export function monogramInitials(name: string | null | undefined): string {
  const words = String(name || "").normalize("NFKC").split(/[\s\-_.&/]+/).map((word) => Array.from(word).find((ch) => /[\p{L}\p{N}]/u.test(ch)) || "").filter(Boolean);
  return words.slice(0, 2).join("").toLocaleUpperCase("en");
}
