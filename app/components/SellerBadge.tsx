import Link from "next/link";
import { sellerHref } from "../../lib/catalog-model";
import Icon from "./Icon";
import StoreLogo from "./StoreLogo";
export default function SellerBadge({
  storeName,
  sellerId,
  storeSlug,
  logoUrl,
}: {
  storeName: string;
  sellerId: string;
  storeSlug?: string | null;
  /** The store's logo (or its initials) next to the name. */
  logoUrl?: string | null;
}) {
  return (
    <Link className="seller-badge" href={sellerHref(sellerId, storeSlug)}>
      <StoreLogo name={storeName} src={logoUrl} size={24} />
      <span>{storeName}</span>
      <Icon name="arrow" size={16} />
    </Link>
  );
}
