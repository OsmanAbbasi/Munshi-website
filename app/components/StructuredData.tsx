import { sellerHref, type Product } from "../../lib/catalog-model";
import { placeProduct } from "../../lib/taxonomy";
import { BRAND, SITE_URL } from "../../lib/brand";
import { CONTACT, EMAILS, FOUNDER, SOCIALS } from "../../lib/contact";
import { cardPrice } from "../../lib/sale-model";
import { LOGO_PATH } from "../../lib/seo";

/**
 * Emits schema.org JSON-LD. Only data already public on the page is included:
 * no seller phone number, no internal WhatsApp JID, no buyer information.
 *
 * Prices are declared only when actually known. The site takes no payment and
 * reserves no stock, so availability reflects display state only.
 */
export default function StructuredData({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // Static, server-rendered object we construct ourselves; JSON.stringify
      // escaping is sufficient here. `<` is escaped so a stray product name
      // can never open a tag.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

/**
 * A product's availability as the page shows it: out of stock at zero or while the store is not taking orders,
 * in stock with a positive quantity, and left out when the stock is unknown ("Contact us to confirm availability").
 */
export function productAvailability(product: Pick<Product, "quantity" | "sellers">, now = Date.now()): string | null {
  const paused = product.sellers?.paused_until;
  if (paused === "infinity" || (typeof paused === "string" && Date.parse(paused) > now)) return "https://schema.org/OutOfStock";
  if (product.quantity === 0) return "https://schema.org/OutOfStock";
  return product.quantity === null ? null : "https://schema.org/InStock";
}

export function productSchema(product: Product, now = Date.now()) {
  const placed = placeProduct(product);
  const url = `${SITE_URL}/products/${product.id}`;
  // The price a buyer pays for one piece today: the sale price during a sale (not a bulk offer), else the normal one.
  const price = cardPrice(product.retail_price, product.sale);
  const saleEnds = product.sale && product.sale.type !== "bulk" ? product.sale.ends_at.slice(0, 10) : null;
  const availability = productAvailability(product, now);
  const description = product.description?.replace(/\s+/g, " ").trim();
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.product_name,
    sku: product.id,
    ...(description ? { description: description.slice(0, 5000) } : {}),
    ...(product.image_urls.length ? { image: product.image_urls } : {}),
    category: `${placed.family.name} > ${placed.subcategory}`,
    url,
    ...(product.rating && product.rating.count > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating.average.toFixed(1), reviewCount: product.rating.count, bestRating: 5, worstRating: 1 } }
      : {}),
    // An offer only with a known price (an offer without one is invalid) and a known store. The store is the
    // seller, not the brand: a store's name says nothing about who made the product.
    ...(product.sellers && price !== null
      ? {
          offers: {
            "@type": "Offer",
            url,
            priceCurrency: "PKR",
            price,
            ...(saleEnds ? { priceValidUntil: saleEnds } : {}),
            ...(availability ? { availability } : {}),
            seller: {
              "@type": "Organization",
              name: product.sellers.store_name,
              url: `${SITE_URL}${sellerHref(product.sellers.id, product.sellers.store_slug)}`,
            },
          },
        }
      : {}),
  };
}

export function storeSchema(
  seller: { id: string; store_name: string },
  productCount: number,
  path = `/seller/${seller.id}`,
) {
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    name: seller.store_name,
    url: `${SITE_URL}${path}`,
    parentOrganization: { "@type": "Organization", name: BRAND },
    ...(productCount
      ? {
          makesOffer: {
            "@type": "OfferCatalog",
            name: `${seller.store_name} listings`,
            numberOfItems: productCount,
          },
        }
      : {}),
  };
}

/**
 * The homepage's WebSite and Organization (Google's site name and logo). sameAs lists official profiles: Munshi's
 * Instagram and Facebook pages (lib/contact.ts SOCIALS) and the founder's LinkedIn.
 */
export const OFFICIAL_PROFILES: readonly string[] = [...SOCIALS.map((s) => s.url), FOUNDER.url];

export function siteSchema() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: BRAND,
      alternateName: ["Munshi", "munshipk"],
      url: SITE_URL,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-PK",
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${SITE_URL}/products?search={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: BRAND,
      alternateName: "Munshi",
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: `${SITE_URL}${LOGO_PATH}`, width: 512, height: 512 },
      image: `${SITE_URL}${LOGO_PATH}`,
      description:
        "A Pakistani marketplace where independent sellers list products over WhatsApp using Munshi, a voice and text assistant.",
      areaServed: "PK",
      sameAs: [...OFFICIAL_PROFILES],
      founder: { "@type": "Person", name: FOUNDER.name, sameAs: FOUNDER.url },
      // The same public contacts the contact page shows (lib/contact.ts). Never a seller's number, never the
      // seller support address (stores only).
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "customer support",
          telephone: CONTACT.support.display.replace(/\s+/g, "-"),
          email: EMAILS.support.address,
          areaServed: "PK",
          availableLanguage: ["en", "ur"],
        },
        { "@type": "ContactPoint", contactType: "customer service", email: EMAILS.inquiry.address, areaServed: "PK", availableLanguage: ["en", "ur"] },
        { "@type": "ContactPoint", contactType: "complaints", email: EMAILS.complaints.address, areaServed: "PK", availableLanguage: ["en", "ur"] },
      ],
    },
  ];
}

export function breadcrumbSchema(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}
