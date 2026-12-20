import Link from "next/link";
import { skipChecklistItem } from "./actions";
import { dashboardPage, type DashboardHome } from "../../../lib/seller/api";
import { errorText } from "../../../lib/accounts/text";
import { DASHBOARD_TEXT as T } from "../../../lib/seller/text";
import UsageToday, { type Usage } from "../../components/UsageToday";
import { VerifiedStar } from "../../components/VerifiedBadge";
import type { SellerTrust } from "../../../lib/seller/trust";
import { formatDate } from "../../../lib/orders/text";
import NoticeDismiss from "../../components/seller/NoticeDismiss";
import { SELLER_SUPPORT } from "../../../lib/seller-support";
import { CONTACT } from "../../../lib/contact";

const NOTICE_TEXT: Record<string, string> = {
  logo_removed: "Munshi removed your store logo.",
  cover_removed: "Munshi removed your store cover.",
  sale_ended_by_admin: "Munshi ended your sale.",
  // An admin removed a Studio or AI picture; it is gone from your listings.
  studio_picture_removed: "Munshi removed a Studio picture from your listings.",
};
// What the store can do next, per notice.
const NOTICE_NEXT: Record<string, { text: string; href: string; link: string }> = {
  logo_removed: { text: "You can upload a new one in", href: "/seller/dashboard/profile", link: "Store profile" },
  cover_removed: { text: "You can upload a new one in", href: "/seller/dashboard/profile", link: "Store profile" },
  studio_picture_removed: { text: "Check the product's pictures in", href: "/seller/dashboard/products", link: "Products" },
};

export default async function DashboardHomePage() {
  const [{ data, error }, usage, trust] = await Promise.all([dashboardPage<DashboardHome>("seller/me"), dashboardPage<{ usage: Usage }>("seller/usage"), dashboardPage<SellerTrust>("seller/verification")]);
  const criteria = trust.data?.progress.criteria ?? [];
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const suspended = data.seller.status === "suspended";
  const orders = Object.entries(data.overview.orders);
  return (
    <>
      <h1>{data.seller.store_name || T.title}</h1>
      {data.seller.store_slug ? (
        <p>
          <a className="btn btn-primary btn-sm" href={`/store/${data.seller.store_slug}`} target="_blank" rel="noopener noreferrer">{T.viewStore} ↗</a>{" "}
          <span className="muted">Your store link: /store/{data.seller.store_slug} (change it in Store profile)</span>
        </p>
      ) : null}
      {suspended ? (
        <p className="form-error">
          {data.restriction?.restricted && data.restriction.kind === "suspension" && data.restriction.until
            ? `Your store is suspended until ${formatDate(data.restriction.until)}. New orders and questions are paused and changes are switched off until then.`
            : T.suspended}
          {data.restriction?.reason ? ` Reason: ${data.restriction.reason}` : ""}
        </p>
      ) : null}
      {/* Notices from Munshi, until the store closes them. */}
      {data.notices?.map((notice) => (
        <div key={notice.id} className="dashboard-notice" role="status">
          <p>
            <strong>{NOTICE_TEXT[notice.kind] || "A notice from Munshi."}</strong>{notice.reason ? ` Reason: ${notice.reason}` : ""}{" "}
            <span className="muted">({formatDate(notice.created_at)}){NOTICE_NEXT[notice.kind] ? <> {NOTICE_NEXT[notice.kind].text} <Link href={NOTICE_NEXT[notice.kind].href}>{NOTICE_NEXT[notice.kind].link}</Link>.</> : null}</span>
          </p>
          <NoticeDismiss id={notice.id} />
        </div>
      ))}
      <p className="muted">{T.whatsappNote}</p>
      <UsageToday usage={usage.data?.usage ?? null} />
      {trust.data ? (
        <section className="dashboard-card">
          <h2>{trust.data.progress.verified ? <><VerifiedStar size={20} /> Verified</> : "Get verified"} <small className="muted">{criteria.filter((c) => c.met).length} of {criteria.length} done</small></h2>
          <p>
            {trust.data.progress.verified
              ? "Your store has the Verified badge."
              : "Buyers see a Verified badge on stores Munshi has checked, with a strong record of delivered orders and ratings."}{" "}
            <Link href="/seller/dashboard/verified">See your progress</Link>
          </p>
        </section>
      ) : null}

      <section className="dashboard-card">
        <h2>
          {T.checklistTitle} <small className="muted">{T.checklistProgress(data.progress.complete, data.progress.total)}</small>
        </h2>
        <progress max={data.progress.total} value={data.progress.complete} />
        <ul className="checklist">
          {data.checklist.map((entry) => {
            const label = T.checklist[entry.item];
            return (
              <li key={entry.item} className={entry.done ? "is-done" : entry.skipped ? "is-skipped" : ""}>
                <span>{label?.label || entry.item}</span>
                {!entry.available ? (
                  <span className="muted">{T.comingSoon}</span>
                ) : entry.done ? (
                  <span className="muted">{T.doneMark}</span>
                ) : (
                  <span className="checklist-actions">
                    {entry.skipped ? <span className="muted">{T.skippedMark}</span> : <Link href={label.href}>{T.setUp}</Link>}
                    {suspended ? null : (
                      <form action={skipChecklistItem.bind(null, entry.item, !entry.skipped)}>
                        <button className="btn btn-ghost btn-sm">{entry.skipped ? T.unskip : T.skip}</button>
                      </form>
                    )}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="dashboard-card">
        <h2>{T.overviewTitle}</h2>
        <div className="stat-row">
          <Link href="/seller/dashboard/products?status=active" className="stat">
            <strong>{data.overview.products.active}</strong>
            <span>{T.activeProducts}</span>
          </Link>
          <Link href="/seller/dashboard/products?status=inactive" className="stat">
            <strong>{data.overview.products.inactive}</strong>
            <span>{T.unpublishedProducts}</span>
          </Link>
        </div>
        <h3><Link href="/seller/dashboard/orders">{T.ordersTitle}</Link></h3>
        {orders.length ? (
          <ul className="plain-list">
            {orders.map(([status, count]) => <li key={status}>{T.orderStatus(status)}: {count}</li>)}
          </ul>
        ) : <p className="muted">{T.noOrders}</p>}
        <h3>{T.mostViewed}</h3>
        {data.overview.most_viewed.length ? (
          <ol className="plain-list">
            {data.overview.most_viewed.map((item) => (
              <li key={item.product_id}>
                <Link href={`/seller/dashboard/products/${item.product_id}`}>{item.product_name}</Link> · {T.views(item.views)}
              </li>
            ))}
          </ol>
        ) : <p className="muted">{T.noViews}</p>}
      </section>

      {data.usage ? (
        <section className="dashboard-card">
          <h2>{T.usageTitle}</h2>
          {data.usage.exempt ? <p>{T.usageExempt}</p> : (
            <ul className="plain-list">
              <li>{T.usageImports}: {T.usageOf(data.usage.document.used, data.usage.document.limit)}</li>
              {data.usage.image_searches ? <li>{T.usagePhotos}: {T.usageOf(data.usage.image_searches.used, data.usage.image_searches.limit)}</li> : null}
              {data.usage.ai_generations ? <li>{T.usageAi}: {T.usageOf(data.usage.ai_generations.used, data.usage.ai_generations.limit)}</li> : null}
            </ul>
          )}
          <p className="muted">{T.usageReset}</p>
        </section>
      ) : null}

      {/* Seller support: for signed-in stores only, never on a public page. */}
      <section className="dashboard-card" aria-labelledby="seller-support-title">
        <h2 id="seller-support-title">Help for your store</h2>
        <p>
          <strong>{SELLER_SUPPORT.label}:</strong> <a href={SELLER_SUPPORT.url}>{SELLER_SUPPORT.address}</a>
        </p>
        <p className="muted">
          {SELLER_SUPPORT.note} For quick questions, message <a href={CONTACT.support.url} target="_blank" rel="noopener noreferrer">{CONTACT.support.who}</a>.
        </p>
      </section>
    </>
  );
}
