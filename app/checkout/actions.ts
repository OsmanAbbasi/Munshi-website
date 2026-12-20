"use server";
// Checkout Server Actions. The catalogue service finds the
// buyer from the session token, checks price, stock and store again, and places one order
// per store through the database. Nothing here trusts a price or a buyer id from the browser.
import { ordersCall, type Preview, type PlaceResult } from "../../lib/orders/api";

// expected_unit_price is the price the buyer was shown, sent only so the service can say "Price updated";
// it is never used as a price.
type CartLine = { product_id: string; quantity: number; expected_unit_price?: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lines = (items: unknown): CartLine[] | null => {
  if (!Array.isArray(items) || !items.length || items.length > 50) return null;
  const out = items.map((item) => {
    const shown = Number(item?.expected_unit_price);
    return { product_id: String(item?.product_id || ""), quantity: Number(item?.quantity), ...(item?.expected_unit_price != null && Number.isFinite(shown) && shown >= 0 && shown < 1e9 ? { expected_unit_price: shown } : {}) };
  });
  return out.every((i) => UUID.test(i.product_id) && Number.isInteger(i.quantity) && i.quantity >= 1 && i.quantity <= 100) ? out : null;
};

export async function previewCheckout(items: unknown): Promise<{ ok: true; data: Preview } | { ok: false; error: string }> {
  const cart = lines(items);
  if (!cart) return { ok: false, error: "invalid_request" };
  return ordersCall<Preview>("buyer/checkout/preview", { items: cart });
}

export type PlaceInput = {
  request_id: string;
  items: CartLine[];
  address_id?: string | null;
  address?: { recipient_name: string; phone: string; address_line: string; area?: string; city: string; notes?: string } | null;
  save_address?: boolean;
  notify?: boolean;
  payments?: Record<string, string | null>;
};

export async function placeOrders(input: PlaceInput): Promise<{ ok: true; data: PlaceResult } | { ok: false; error: string }> {
  const cart = lines(input?.items);
  if (!cart || !UUID.test(String(input?.request_id || ""))) return { ok: false, error: "invalid_request" };
  const text = (value: unknown, max: number) => String(value ?? "").slice(0, max);
  return ordersCall<PlaceResult>("buyer/orders/place", {
    request_id: input.request_id,
    items: cart,
    ...(input.address_id && UUID.test(input.address_id)
      ? { address_id: input.address_id }
      : {
          address: input.address
            ? {
                recipient_name: text(input.address.recipient_name, 80),
                phone: text(input.address.phone, 32),
                address_line: text(input.address.address_line, 300),
                area: text(input.address.area, 80),
                city: text(input.address.city, 80),
                notes: text(input.address.notes, 300),
              }
            : null,
          save_address: input.save_address !== false,
        }),
    notify: input.notify !== false,
    // A store's payment method id, or null for cash on delivery. The service checks it belongs to that store.
    payments: Object.fromEntries(Object.entries(input.payments || {}).filter(([store, method]) => UUID.test(store) && (method === null || UUID.test(String(method)))).slice(0, 50)),
  });
}
