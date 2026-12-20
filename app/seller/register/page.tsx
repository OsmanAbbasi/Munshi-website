import Link from "next/link";
import VerifyFlow from "../../components/VerifyFlow";
import { initialFlow, PRIVATE_PAGE } from "../../../lib/accounts/flow";
import { TEXT } from "../../../lib/accounts/text";

export const metadata = { title: TEXT.seller.registerTitle, ...PRIVATE_PAGE };

export default async function SellerRegisterPage() {
  return (
    <section className="container section account-page">
      <h1>{TEXT.seller.registerTitle}</h1>
      <p className="muted">{TEXT.seller.registerIntro}</p>
      <VerifyFlow purpose="seller_register" initial={await initialFlow("seller_register")} />
      <p className="account-links">
        <Link href="/seller/signin">{TEXT.signIn}</Link>
      </p>
    </section>
  );
}
