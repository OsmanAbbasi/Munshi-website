"use client";
// Checkout: current prices and stock from the catalogue
// service, a delivery address, cash on delivery, then one order per store. The cart
// keeps anything that was not ordered.
import Link from "next/link";
import { useRouter } from "next/navigation";
import DirectPaymentNotice from "./DirectPaymentNotice";
import { ProtectionPanel } from "./ProtectedBadge";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "../context/CartContext";
import { previewCheckout, placeOrders } from "../checkout/actions";
import { errorText } from "../../lib/accounts/text";
import type { Address, Preview } from "../../lib/orders/api";
import { ORDER_TEXT as T, SAFETY_LINE, rupees } from "../../lib/orders/text";

type Props = { addresses: Address[]; buyerName: string | null; buyerPhone: string | null };

export default function CheckoutForm({ addresses, buyerName, buyerPhone }: Props) {
  const router = useRouter();
  const { items, hydrated, removeItem } = useCart();
  const cart = useMemo(
    () => items.filter((i) => i.availability !== "unavailable" && i.cartQty > 0).map((i) => ({ product_id: i.id, quantity: Math.min(i.cartQty, 100) })),
    [items],
  );
  const cartKey = JSON.stringify(cart);
  const [preview, setPreview] = useState<{ key: string; data: Preview | null; error: string | null } | null>(null);
  const [requestId] = useState(() => crypto.randomUUID());
  const [addressId, setAddressId] = useState<string>(addresses[0]?.id || "new");
  const [placing, setPlacing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated || !cart.length) return;
    let cancelled = false;
    void previewCheckout(cart).then((result) => {
      if (!cancelled) setPreview({ key: cartKey, data: result.ok ? result.data : null, error: result.ok ? null : result.error });
    });
    return () => { cancelled = true; };
    // cartKey captures the cart's contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, cartKey]);

  if (!hydrated) return <p className="muted">{T.checkout.checking}</p>;
  if (!cart.length) {
    return (
      <div className="empty-state">
        <p>{T.checkout.empty}</p>
        <Link className="btn btn-primary" href="/products">{T.checkout.browse}</Link>
      </div>
    );
  }
  const current = preview?.key === cartKey ? preview : null;
  if (!current) return <p className="muted" role="status">{T.checkout.checking}</p>;
  if (!current.data) return <p className="form-error" role="alert">{errorText(current.error)}</p>;
  const { stores, unavailable } = current.data;

  async function submit(form: FormData) {
    setPlacing(true);
    setProblem(null);
    const field = (name: string) => String(form.get(name) || "");
    // Each line carries the price shown here, so a sale that started or ended meanwhile is caught.
    const orderItems = stores.flatMap((store) => store.items.map((item) => ({ product_id: item.product_id, quantity: item.quantity, expected_unit_price: item.unit_price })));
    // Each store's chosen payment method ("cod" means cash on delivery).
    const payments: Record<string, string | null> = {};
    for (const store of stores) {
      const choice = String(form.get(`pay_${store.seller_id}`) || "cod");
      payments[store.seller_id] = choice === "cod" ? null : choice;
    }
    const result = await placeOrders({
      request_id: requestId,
      items: orderItems,
      payments,
      address_id: addressId !== "new" ? addressId : null,
      address: addressId === "new"
        ? { recipient_name: field("recipient_name"), phone: field("phone"), address_line: field("address_line"), area: field("area"), city: field("city"), notes: field("notes") }
        : null,
      save_address: form.get("save_address") === "on",
      notify: form.get("notify") === "on",
    });
    if (!result.ok) {
      setPlacing(false);
      setProblem(errorText(result.error));
      return;
    }
    const placed = result.data.orders.filter((o) => o.order_number);
    const failed = result.data.orders.filter((o) => !o.order_number);
    // Ordered items leave the cart; anything not ordered stays.
    for (const order of placed) {
      const store = stores.find((s) => s.seller_id === order.seller_id);
      store?.items.forEach((item) => removeItem(item.product_id));
    }
    if (!failed.length) {
      router.push(`/orders?placed=${encodeURIComponent(placed.map((o) => o.order_number).join(","))}`);
      return;
    }
    setPlacing(false);
    // "Price updated": nothing was placed for those stores; show the current prices before trying again.
    if (failed.some((o) => o.error === "price_changed")) {
      const fresh = await previewCheckout(cart);
      if (fresh.ok) setPreview({ key: cartKey, data: fresh.data, error: null });
    }
    const names = failed.map((o) => `${stores.find((s) => s.seller_id === o.seller_id)?.store_name || "A store"}: ${errorText(o.error)}`);
    setProblem(`${placed.length ? `${placed.map((o) => o.order_number).join(", ")} placed. ` : ""}${T.checkout.partial} ${names.join(" ")} ${T.checkout.retry}`);
  }

  return (
    <form action={submit} className="checkout-form">
      {unavailable.length ? <p className="notice" role="status">{T.checkout.unavailable(unavailable.length)}</p> : null}
      <p className="muted">{T.checkout.perStore}</p>
      {stores.map((store) => (
        <section className="dashboard-card checkout-store" key={store.seller_id}>
          <h2>{T.checkout.storeHeading(store.store_name)}</h2>
          <ul className="checkout-items">
            {store.items.map((item) => (
              <li key={item.product_id}>
                <span>
                  {item.product_name} × {item.quantity}
                  {item.stock !== null && item.requested > item.stock ? <small className="muted"> · {T.checkout.capped(item.stock)}</small> : null}
                </span>
                <strong>{rupees(item.unit_price * item.quantity)}</strong>
              </li>
            ))}
          </ul>
          <p className="checkout-total">
            <span>{T.checkout.subtotal}</span>
            <strong>{rupees(store.subtotal)}</strong>
          </p>
          <p className="muted">{T.checkout.delivery}: {T.checkout.deliveryNote}</p>
          <fieldset className="address-choices">
            <legend><strong>{T.checkout.paymentFor(store.store_name)}</strong></legend>
            {(store.payment_options || [{ id: null, kind: "cod", label: T.checkout.cod }]).map((option, i) => (
              <label key={option.id || "cod"}>
                <input type="radio" name={`pay_${store.seller_id}`} value={option.id || "cod"} defaultChecked={i === 0} required />
                <span>{option.label}{option.kind === "munshi_protected" ? "" : option.kind === "cod" ? ` · ${T.checkout.codNote}` : ` · ${T.checkout.transferNote}`}</span>
              </label>
            ))}
          </fieldset>
          {store.protected ? (
            <>
              <ProtectionPanel on />
              <p className="muted">Once the store confirms your order, you pay Munshi&rsquo;s account shown on your order page. <a href={`/seller/${store.seller_id}#returns`}>Store&rsquo;s returns policy</a></p>
            </>
          ) : <DirectPaymentNotice />}
        </section>
      ))}

      <section className="dashboard-card">
        <h2>{T.checkout.addressTitle}</h2>
        {addresses.length ? (
          <fieldset className="address-choices">
            <legend className="muted">{T.checkout.savedAddress}</legend>
            {addresses.map((a) => (
              <label key={a.id}>
                <input type="radio" name="address_choice" value={a.id} checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                <span>{a.recipient_name}, {[a.address_line, a.area, a.city].filter(Boolean).join(", ")}</span>
              </label>
            ))}
            <label>
              <input type="radio" name="address_choice" value="new" checked={addressId === "new"} onChange={() => setAddressId("new")} />
              <span>{T.checkout.newAddress}</span>
            </label>
          </fieldset>
        ) : null}
        {addressId === "new" ? (
          <div className="form-grid">
            <label>{T.checkout.recipient}<input className="input" name="recipient_name" defaultValue={buyerName || ""} maxLength={80} required autoComplete="name" /></label>
            <label>
              {T.checkout.phone}
              <input className="input" name="phone" type="tel" inputMode="tel" defaultValue={buyerPhone || ""} maxLength={32} required autoComplete="tel" />
              <small className="muted">{T.checkout.phoneHint}</small>
            </label>
            <label>{T.checkout.addressLine}<input className="input" name="address_line" minLength={3} maxLength={300} required autoComplete="street-address" /></label>
            <label>{T.checkout.area}<input className="input" name="area" maxLength={80} /></label>
            <label>{T.checkout.city}<input className="input" name="city" maxLength={80} required autoComplete="address-level2" /></label>
            <label>{T.checkout.notes}<input className="input" name="notes" maxLength={300} /></label>
            <label className="checkbox"><input type="checkbox" name="save_address" defaultChecked /> {T.checkout.saveAddress}</label>
          </div>
        ) : null}
      </section>

      <section className="dashboard-card">
        <label className="checkbox"><input type="checkbox" name="notify" defaultChecked /> {T.checkout.notify}</label>
        <p className="safety-line">{SAFETY_LINE}</p>
      </section>

      <p className="muted">{T.checkout.privacy}</p>
      {problem ? <p className="form-error" role="alert">{problem}</p> : null}
      <button className="btn btn-primary" disabled={placing || !stores.length}>{placing ? T.checkout.placing : T.checkout.place}</button>
    </form>
  );
}
