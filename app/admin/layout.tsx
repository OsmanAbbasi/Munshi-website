import Link from "next/link";
import { notFound } from "next/navigation";
import { PRIVATE_PAGE } from "../../lib/accounts/flow";
import { currentAccount } from "../../lib/accounts/session";
import { ADMIN_TEXT as T } from "../../lib/admin/text";

export const metadata = { title: T.title, ...PRIVATE_PAGE };
export const dynamic = "force-dynamic";

// Admins only. Everyone else, signed in or not, gets "not found";
// the catalogue service checks the admin role again on every call.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const account = await currentAccount();
  if (!account?.admin) notFound();
  return (
    <section className="container section dashboard admin">
      <nav className="dashboard-nav" aria-label={T.title}>
        <Link href="/admin">{T.nav.overview}</Link>
        <Link href="/admin/sellers">{T.nav.sellers}</Link>
        <Link href="/admin/buyers">{T.nav.buyers}</Link>
        <Link href="/admin/orders">{T.nav.orders}</Link>
        <Link href="/admin/fees">{T.nav.fees}</Link>
        <Link href="/admin/moderation">{T.nav.moderation}</Link>
        <Link href="/admin/disputes">{T.nav.disputes}</Link>
        <Link href="/admin/trust">{T.nav.trust}</Link>
        <Link href="/admin/protected">{T.nav.protected}</Link>
        <Link href="/admin/search">{T.nav.search}</Link>
        <Link href="/admin/banners">{T.nav.banners}</Link>
        <Link href="/admin/categories">{T.nav.categories}</Link>
        <Link href="/admin/sales">{T.nav.sales}</Link>
        <Link href="/admin/reviews">{T.nav.reviews}</Link>
        <Link href="/admin/integrations">{T.nav.integrations}</Link>
        <Link href="/admin/studio">{T.nav.studio}</Link>
        <Link href="/admin/plans">{T.nav.plans}</Link>
        <Link href="/admin/traffic">{T.nav.traffic}</Link>
        <Link href="/admin/audit">{T.nav.audit}</Link>
      </nav>
      <div className="dashboard-body">{children}</div>
    </section>
  );
}
