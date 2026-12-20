import { ImageResponse } from "next/og";
import { getProducts, getSellerBySlug } from "../../../lib/catalog";
import { getStoreRating, NEW_SELLER_BELOW } from "../../../lib/reviews";
import { BRAND } from "../../../lib/brand";
import { sharePhoto as photo } from "../../../lib/og-photo";

export const alt = "Store on Munshi Mart";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The store's share card (WhatsApp, Facebook, X): picture, name, city, "Shop on Munshi Mart", its
// rating once it has enough ratings, and up to 3 product photos. Public listing data only.
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = await getSellerBySlug(slug);
  const seller = found.data?.seller;
  const [products, rating] = seller ? await Promise.all([getProducts(seller.id), getStoreRating(seller.id)]) : [{ data: [] }, null];
  const name = seller?.store_name || BRAND;
  const [avatar, ...photos] = await Promise.all([
    photo(seller?.avatar_url, 160),
    ...products.data.filter((p) => p.image_urls.length).slice(0, 3).map((p) => photo(p.image_urls[0], 300)),
  ]);
  const shown = photos.filter((p): p is string => Boolean(p));
  const rated = rating && rating.count >= NEW_SELLER_BELOW;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: "64px", gap: "48px", alignItems: "center",
        background: "linear-gradient(160deg, #061c16 0%, #0d3528 50%, #082319 100%)", color: "#fffef2", fontFamily: "Arial, Helvetica, sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} width={120} height={120} style={{ borderRadius: "60px", border: "4px solid #f3d27a" }} alt="" />
            ) : (
              <div style={{ display: "flex", width: "120px", height: "120px", borderRadius: "60px", border: "4px solid #f3d27a", background: "#10261F",
                alignItems: "center", justifyContent: "center", color: "#E9B949", fontSize: "64px", fontWeight: 800 }}>M</div>
            )}
            <div style={{ display: "flex", fontSize: "24px", letterSpacing: "4px", color: "#f3d27a", fontWeight: 700 }}>SHOP ON {BRAND.toUpperCase()}</div>
          </div>
          <div style={{ display: "flex", fontSize: name.length > 24 ? "64px" : "80px", fontWeight: 800, lineHeight: 1.05, marginTop: "30px" }}>{name.slice(0, 44)}</div>
          {seller?.city ? <div style={{ display: "flex", fontSize: "34px", color: "#d4e0d3", marginTop: "18px" }}>{seller.city}</div> : null}
          <div style={{ display: "flex", fontSize: "30px", color: "#f3d27a", marginTop: "22px" }}>
            {rated ? `Rated ${rating.average.toFixed(1)}/5 · ${rating.positivePct}% positive · ${rating.count} ratings` : `${products.data.length} active ${products.data.length === 1 ? "listing" : "listings"}`}
          </div>
        </div>
        {shown.length ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {shown.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={src} width={shown.length === 1 ? 360 : 150} height={shown.length === 1 ? 360 : 150} style={{ borderRadius: "18px", border: "2px solid rgba(243,210,122,0.5)" }} alt="" />
            ))}
          </div>
        ) : null}
      </div>
    ),
    { ...size },
  );
}
