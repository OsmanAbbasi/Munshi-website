import Link from "next/link";
import { signOut } from "./actions";
import { PRIVATE_PAGE } from "../../lib/accounts/flow";
import { maskedPhone } from "../../lib/accounts/model";
import { anonClient, currentAccount } from "../../lib/accounts/session";
import { TEXT } from "../../lib/accounts/text";

export const metadata = { title: TEXT.accountPage.title, ...PRIVATE_PAGE };

export default async function AccountPage() {
  const account = await currentAccount();
  if (!account) {
    return (
      <section className="container section account-page">
        <h1>{TEXT.accountPage.title}</h1>
        <p className="muted">{TEXT.accountPage.signedOut}</p>
        <div className="account-choices">
          <div className="card">
            <p>{TEXT.accountPage.buyerChoice}</p>
            <Link className="btn btn-primary" href="/signin">{TEXT.signIn}</Link>
          </div>
          <div className="card">
            <p>{TEXT.accountPage.sellerChoice}</p>
            <Link className="btn btn-outline" href="/seller/signin">{TEXT.seller.signInTitle}</Link>
          </div>
        </div>
      </section>
    );
  }
  // Row-level security returns only this buyer's own row.
  const client = anonClient(account.accessToken);
  const { data: buyer } = client
    ? await client.from("buyers").select("display_name").eq("auth_user_id", account.userId).maybeSingle()
    : { data: null };
  return (
    <section className="container section account-page">
      <h1>{buyer?.display_name ? `${TEXT.accountPage.title}: ${buyer.display_name}` : TEXT.accountPage.title}</h1>
      <p className="muted">
        {TEXT.accountPage.signedInAs} {maskedPhone(account.phone)}
      </p>
      <p>
        <Link href="/orders">Your orders</Link> · <Link href="/questions">Your questions</Link>
      </p>
      {account.admin ? <p><Link href="/admin">Admin panel</Link></p> : null}
      <p>
        <Link href="/seller/account">{TEXT.seller.accountTitle}</Link>
      </p>
      <form action={signOut}>
        <button className="btn btn-outline btn-sm">{TEXT.signOut}</button>
      </form>
    </section>
  );
}
