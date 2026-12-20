import Link from "next/link";
import CheckoutForm from "../components/CheckoutForm";
import { PRIVATE_PAGE } from "../../lib/accounts/flow";
import { currentAccount } from "../../lib/accounts/session";
import { errorText } from "../../lib/accounts/text";
import { ordersCall, type Address } from "../../lib/orders/api";
import { ORDER_TEXT as T } from "../../lib/orders/text";

export const metadata = { title: T.checkout.title, ...PRIVATE_PAGE };
export const dynamic = "force-dynamic";

// Signed-in buyers only; one order per store.
export default async function CheckoutPage() {
  if (!(await currentAccount())) {
    return (
      <section className="container section account-page">
        <h1>{T.checkout.signInTitle}</h1>
        <p className="muted">{T.checkout.signInIntro}</p>
        <Link className="btn btn-primary" href="/signin?next=/checkout">{T.checkout.signIn}</Link>
      </section>
    );
  }
  const result = await ordersCall<{ addresses: Address[]; buyer: { display_name: string | null; phone: string | null } }>("buyer/addresses/list");
  return (
    <section className="container section checkout-page">
      <h1>{T.checkout.title}</h1>
      {result.ok ? (
        <CheckoutForm addresses={result.data.addresses} buyerName={result.data.buyer.display_name} buyerPhone={result.data.buyer.phone} />
      ) : (
        <p className="form-error">{errorText(result.error)}</p>
      )}
    </section>
  );
}
