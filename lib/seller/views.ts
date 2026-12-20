import "server-only";
// Product page views for the seller dashboard and the traffic records: the product id, plus the IP for a daily-rotating hash the service makes and
// never stores. Runs after the page is sent (next/server after()).
import { callAccounts } from "../accounts/service";

export async function countProductView(productId: string, ip = "", ref: "share" | null = null) {
  // ref "share": the visit came from a shared link.
  await callAccounts("product-view", { product_id: productId, ...(ip ? { ip } : {}), ...(ref ? { ref } : {}) }).catch(() => undefined);
}
