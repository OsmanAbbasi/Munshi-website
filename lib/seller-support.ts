// The seller support address is for stores and Munshi Connect clients only. It appears in
// the seller dashboard (signed-in stores) and in the reply to a sent Munshi Connect request, never on a public page,
// in structured data or in a browser bundle: server-only, so a client component cannot import it.
import "server-only";

export const SELLER_SUPPORT = {
  label: "Seller support",
  address: "sellersupport@munshipk.com",
  url: "mailto:sellersupport@munshipk.com",
  note: "For your store: listings, orders, payments and payouts, Studio, your account, and Munshi Connect setup.",
} as const;
