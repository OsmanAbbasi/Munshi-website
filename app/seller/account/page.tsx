import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "../../account/actions";
import { PRIVATE_PAGE } from "../../../lib/accounts/flow";
import { maskedPhone } from "../../../lib/accounts/model";
import { anonClient, currentAccount } from "../../../lib/accounts/session";
import { TEXT } from "../../../lib/accounts/text";

export const metadata = { title: TEXT.seller.accountTitle, ...PRIVATE_PAGE };

type MySeller = { id: string; store_name: string | null; status: string };

export default async function SellerAccountPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const account = await currentAccount();
  if (!account) redirect("/seller/signin");
  const { welcome } = await searchParams;
  // munshi_my_seller() returns only the signed-in seller's own store.
  const client = anonClient(account.accessToken);
  const { data } = client ? await client.rpc("munshi_my_seller") : { data: null };
  const seller = (Array.isArray(data) ? data[0] : null) as MySeller | null;
  const store = seller?.store_name || "";
  return (
    <section className="container section account-page">
      <h1>{TEXT.seller.accountTitle}</h1>
      {seller && welcome === "claimed" ? <p className="notice">{TEXT.seller.claimed(store)}</p> : null}
      {seller && welcome === "created" ? <p className="notice">{TEXT.seller.created(store)}</p> : null}
      <p className="muted">
        {TEXT.accountPage.signedInAs} {maskedPhone(account.phone)}
      </p>
      {seller ? (
        <>
          <h2>{store}</h2>
          {seller.status === "suspended" ? <p className="form-error">{TEXT.seller.suspended}</p> : null}
          <p>
            <Link href={`/seller/${seller.id}`}>/seller/{seller.id}</Link>
          </p>
          <p>
            <Link className="btn btn-primary" href="/seller/dashboard">{TEXT.seller.openDashboard}</Link>
          </p>
        </>
      ) : (
        <p>
          {TEXT.seller.notSeller} <Link href="/seller/register">{TEXT.seller.register}</Link>
        </p>
      )}
      <form action={signOut}>
        <button className="btn btn-outline btn-sm">{TEXT.signOut}</button>
      </form>
    </section>
  );
}
