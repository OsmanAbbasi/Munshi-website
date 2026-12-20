// The Deals page's store card (logo, "up to X% off", the Featured label and Verified badge) and partner
// deal card (the website's name or logo, its own prices as last checked, the percent off, a counted /go/ link; no
// Verified, Featured or Munshi Protected wording on partner items).
import Link from "next/link";
import { formatPrice, sellerHref } from "../../lib/catalog-model";
import { checkedAgo, type KonnectDeal, type StoreDeal } from "../../lib/deals-model";
import { partnerLogo } from "../../lib/konnect-logo";
import StoreLogo from "./StoreLogo";
import SaleTag from "./SaleTag";
import FeaturedTag from "./FeaturedTag";
import VerifiedBadge from "./VerifiedBadge";
import StoreMonogram from "./StoreMonogram";

export function StoreDealCard({ store }: { store: StoreDeal }) {
  return (
    <Link className="deal-store-card" href={sellerHref(store.seller.id, store.seller.store_slug)}>
      <StoreLogo name={store.seller.store_name} src={store.seller.avatar_url} size={48} />
      <span>
        <strong>{store.seller.store_name}</strong> <VerifiedBadge verified={store.seller.verified_badge} compact /> <FeaturedTag on={store.featured} />
        <small>{store.upTo ? `up to ${store.upTo}% off` : store.bulk || "Sale on"} · {store.count} {store.count === 1 ? "deal" : "deals"}</small>
      </span>
    </Link>
  );
}

export function KonnectDealCard({ deal, now }: { deal: KonnectDeal; now: number }) {
  const logo = partnerLogo(deal.logo_url);
  const body = (
    <>
      <span className="konnect-deal-store">
        {/* eslint-disable-next-line @next/next/no-img-element -- the partner's own 512 px logo */}
        {logo ? <img src={logo} alt="" width={28} height={28} className="partner-logo" /> : <StoreMonogram name={deal.store_name} size={28} />}
        <span>{deal.store_name}</span>
      </span>
      <strong className="konnect-deal-title">{deal.title}</strong>
      <span className="konnect-deal-prices"><SaleTag label={`${deal.percent_off}% off`} /> <b>{formatPrice(deal.sale_price)}</b> <s className="was-price">{formatPrice(deal.regular_price)}</s></span>
      <small className="muted">Price from {deal.host}, {checkedAgo(deal.synced_at, now)}</small>
    </>
  );
  return deal.token ? <a className="konnect-deal-card" href={`/go/${deal.token}`} rel="nofollow">{body}</a> : <div className="konnect-deal-card">{body}</div>;
}
