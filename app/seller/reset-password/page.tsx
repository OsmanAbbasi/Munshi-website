import Link from "next/link";
import VerifyFlow from "../../components/VerifyFlow";
import { initialFlow, PRIVATE_PAGE } from "../../../lib/accounts/flow";
import { TEXT } from "../../../lib/accounts/text";

export const metadata = { title: TEXT.seller.resetTitle, ...PRIVATE_PAGE };

export default async function SellerResetPage() {
  return (
    <section className="container section account-page">
      <h1>{TEXT.seller.resetTitle}</h1>
      <p className="muted">{TEXT.seller.resetIntro}</p>
      <VerifyFlow purpose="password_reset" initial={await initialFlow("password_reset")} />
      <p className="account-links">
        <Link href="/seller/signin">{TEXT.signIn}</Link>
      </p>
    </section>
  );
}
