import Link from "next/link";
import { redirect } from "next/navigation";
import { PRIVATE_PAGE } from "../../../lib/accounts/flow";
import { currentAccount } from "../../../lib/accounts/session";
import { dashboardCall } from "../../../lib/seller/api";
import { isStoreSlug } from "../../../lib/catalog-model";
import { DASHBOARD_TEXT as T } from "../../../lib/seller/text";

export const metadata = { title: T.title, ...PRIVATE_PAGE };

// Signed-in sellers only. Each page and Server Function checks again; the
// catalogue service checks the token and the store on every call.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!(await currentAccount())) redirect("/seller/signin");
  // New reviews since the store last opened the Reviews tab, and its public link.
  const badge = await dashboardCall<{ new_reviews: number; store_slug: string | null }>("seller/reviews/badge");
  const slug = badge.ok && isStoreSlug(badge.data.store_slug) ? badge.data.store_slug : null;
  const fresh = badge.ok ? badge.data.new_reviews : 0;
  // The Munshi Protected page only while Munshi offers it (or the store still has it on).
  const prot = await dashboardCall<{ available: boolean }>("seller/protected");
  const showProtected = prot.ok && prot.data.available;
  return (
    <section className="container section dashboard">
      <nav className="dashboard-nav" aria-label={T.title}>
        {slug ? (
          <a className="btn btn-primary btn-sm view-store" href={`/store/${slug}`} target="_blank" rel="noopener noreferrer">
            {T.viewStore} <span aria-hidden="true">↗</span><span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        ) : null}
        <Link href="/seller/dashboard">{T.nav.home}</Link>
        <Link href="/seller/dashboard/products">{T.nav.products}</Link>
        <Link href="/seller/dashboard/orders">{T.nav.orders}</Link>
        <Link href="/seller/dashboard/questions">{T.nav.questions}</Link>
        <Link href="/seller/dashboard/reviews">
          {T.nav.reviews}
          {fresh > 0 ? <span className="nav-badge" aria-label={`${fresh} new`}>{fresh > 99 ? "99+" : fresh}</span> : null}
        </Link>
        <Link href="/seller/dashboard/stats">{T.nav.stats}</Link>
        <Link href="/seller/dashboard/verified">{T.nav.verified}</Link>
        <Link href="/seller/dashboard/payments">{T.nav.payments}</Link>
        <Link href="/seller/dashboard/sales">{T.nav.sales}</Link>
        <Link href="/seller/dashboard/studio">{T.nav.studio}</Link>
        {showProtected ? <Link href="/seller/dashboard/protected">{T.nav.protected}</Link> : null}
        <Link href="/seller/dashboard/fees">{T.nav.fees}</Link>
        <Link href="/seller/dashboard/profile">{T.nav.profile}</Link>
        <Link href="/seller/dashboard/faq">{T.nav.faq}</Link>
        <Link href="/seller/account">{T.nav.account}</Link>
      </nav>
      <div className="dashboard-body">{children}</div>
    </section>
  );
}
