import { redirect } from "next/navigation";
import VerifyFlow from "../components/VerifyFlow";
import { initialFlow, PRIVATE_PAGE } from "../../lib/accounts/flow";
import { safeNext } from "../../lib/accounts/model";
import { currentAccount } from "../../lib/accounts/session";
import { TEXT } from "../../lib/accounts/text";

export const metadata = { title: TEXT.buyer.title, ...PRIVATE_PAGE };

export default async function BuyerSignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const params = await searchParams;
  const next = safeNext(Array.isArray(params.next) ? params.next[0] : params.next);
  if (await currentAccount()) redirect(next);
  return (
    <section className="container section account-page">
      <h1>{TEXT.buyer.title}</h1>
      <p className="muted">{TEXT.buyer.intro}</p>
      <VerifyFlow purpose="buyer_signin" initial={await initialFlow("buyer_signin")} next={next} />
    </section>
  );
}
