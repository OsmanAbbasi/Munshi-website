import Link from "next/link";
import { redirect } from "next/navigation";
import SellerSignInForm from "../../components/SellerSignInForm";
import { PRIVATE_PAGE } from "../../../lib/accounts/flow";
import { currentAccount } from "../../../lib/accounts/session";
import { TEXT } from "../../../lib/accounts/text";

export const metadata = { title: TEXT.seller.signInTitle, ...PRIVATE_PAGE };

export default async function SellerSignInPage() {
  if (await currentAccount()) redirect("/seller/dashboard");
  return (
    <section className="container section account-page">
      <h1>{TEXT.seller.signInTitle}</h1>
      <SellerSignInForm />
      <p className="account-links">
        <Link href="/seller/reset-password">{TEXT.seller.forgot}</Link>
        <span>
          {TEXT.seller.noAccount} <Link href="/seller/register">{TEXT.seller.register}</Link>
        </span>
      </p>
    </section>
  );
}
