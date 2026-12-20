import Link from "next/link";
import { getProducts } from "../lib/catalog";
import { filterProducts, buildStoreDirectory, sellerHref } from "../lib/catalog-model";
import { FAMILIES, familyCounts } from "../lib/taxonomy";
import { SELL_URL, WHATSAPP_NUMBER } from "../lib/brand";
import HeroArt from "./components/HeroArt";
import HeroBackdrop from "./components/HeroBackdrop";
import { KONNECT_TEXT, NAMES } from "../lib/site-text";

const ASK_MUNSHI_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Assalam o Alaikum Munshi!")}`;
import ProductGrid from "./components/ProductGrid";
import CatalogError from "./components/CatalogError";
import Icon from "./components/Icon";
import StructuredData, { siteSchema } from "./components/StructuredData";
import PromoSection from "./components/promo/PromoSection";
import { getPromoSlots } from "../lib/promo";
import { getCategoryArt } from "../lib/category-art";
import { dealsEnabled } from "../lib/deals";
import { artFor } from "../lib/category-art-model";
import { byTier } from "../lib/store-tier";
import StoreLogo from "./components/StoreLogo";
import { salesBySeller } from "../lib/sale-model";
import { pageMeta } from "../lib/seo";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({
  path: "/",
  absolute: true,
  title: "Munshi Mart — Pakistan's WhatsApp-native marketplace",
  description:
    "Shop independent Pakistani stores in one marketplace. Browse by category or store, compare prices, and order or ask questions through Munshi on WhatsApp.",
});
export default async function Home({ searchParams }: { searchParams: Promise<{ promo_mock?: string; art_mock?: string }> }) {
  // promo_mock: labelled example banners, development only (lib/promo.ts ignores it on the live site).
  const { promo_mock, art_mock } = await searchParams;
  const [{ data, error }, promoSlots, art, deals] = await Promise.all([getProducts(), getPromoSlots(promo_mock), getCategoryArt(art_mock), dealsEnabled()]);
  const latest = filterProducts(data, {}).slice(0, 8);
  // Tiles are driven by live stock, so a shopper never lands on an empty shelf.
  const counts = familyCounts(data);
  const families = FAMILIES.filter((f) => (counts.get(f.slug) || 0) > 0)
    .sort((a, b) => (counts.get(b.slug) || 0) - (counts.get(a.slug) || 0))
    .slice(0, 8);
  // Every department with live stock, for the quick row under the hero.
  const allFamilies = FAMILIES.filter((f) => (counts.get(f.slug) || 0) > 0);
  const directory = buildStoreDirectory(data);
  // A "Sale on" pill for stores with products on sale.
  const onSale = salesBySeller(data);
  // Featured and Verified stores first (the shared tier order), then the most listings.
  const stores = byTier([...directory].sort((a, b) => b.productCount - a.productCount), (s) => s.seller).slice(0, 6);
  return (
    <>
      {siteSchema().map((schema, index) => (
        <StructuredData key={index} data={schema} />
      ))}
      <section className="hero">
        <HeroBackdrop />
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="yellow-dot" /> PAKISTAN&rsquo;S WHATSAPP-NATIVE
              MARKETPLACE
            </p>
            <h1 lang="ur-Latn">
              Bas poochho.
              <br />
              <em>Munshi dhoond dega.</em>
            </h1>
            <p className="hero-translation">Just ask. Munshi will find it.</p>
            <p className="hero-description">
              Type it, say it in a voice note, or send a photo. Munshi finds it
              from Pakistani sellers, here or on WhatsApp, in your own language.
              Orders and questions go through Munshi, so every order is tracked.
            </p>
            <div className="hero-actions">
              <Link href="/products" className="btn btn-yellow">
                Start browsing <Icon name="arrow" />
              </Link>
              <a
                href={ASK_MUNSHI_URL}
                className="btn hero-whatsapp glass"
                target="_blank"
                rel="noreferrer"
              >
                <Icon name="chat" /> Ask Munshi on WhatsApp
              </a>
            </div>
            <Link href="/seller" className="hero-secondary hero-sell-link">
              Sell on Munshi Mart: list your products free
            </Link>
            <div className="hero-footnote">
              <Icon name="store" size={16} />
              Local Pakistani sellers · Ask in Urdu, English, Punjabi, Sindhi or Pashto
            </div>
          </div>
          <HeroArt />
        </div>
      </section>
      {/* Right below the hero: Konnect search, the categories row
          and the latest products on the same deep green, in dark glass with thin gold borders. */}
      <div className="home-showcase">
      <HeroBackdrop />
      <section className="konnect-strip" aria-label={NAMES.konnect.name}>
        <form className="container konnect-search" role="search" action="/konnect">
          <span className="konnect-label">
            <strong>{NAMES.konnect.name}</strong> <small>{NAMES.konnect.description}</small>
          </span>
          <input className="input" type="search" name="q" placeholder={KONNECT_TEXT.placeholder} aria-label={KONNECT_TEXT.placeholder} maxLength={200} />
          <button className="btn btn-primary">{KONNECT_TEXT.search}</button>
        </form>
      </section>
      {allFamilies.length > 0 && (
        <nav className="category-row" aria-label="Shop by category">
          <div className="container">
            {/* The Deals chip, only while the Deals page is on. */}
            {deals ? <Link className="deals-chip" href="/deals"><span aria-hidden="true">%</span>Deals</Link> : null}
            {allFamilies.map((family) => (
              <Link key={family.slug} href={`/products?family=${family.slug}`}>
                {/* A small round picture when the category has one, otherwise today's icon. */}
                {artFor(art, family.slug).image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 600 px WebP shown at 20 px; tiny and lazy
                  <img className="chip-thumb" src={artFor(art, family.slug).image!} alt="" width={20} height={20} loading="lazy" decoding="async" />
                ) : (
                  <span aria-hidden="true">{family.symbol}</span>
                )}
                {family.name}
                <small>{counts.get(family.slug)}</small>
              </Link>
            ))}
          </div>
        </nav>
      )}
      {/* Promo banners (hidden when nothing is live). */}
      <PromoSection slots={promoSlots} />
      <section className="section container latest-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">FRESH ON THE SHELVES</p>
            <h2>Just listed.</h2>
          </div>
          <Link className="text-link" href="/products">
            View all products <Icon name="arrow" size={17} />
          </Link>
        </div>
        {error ? (
          <CatalogError message={error} retryHref="/" />
        ) : (
          <ProductGrid
            products={latest}
            emptyMessage="Our independent stores are getting their shelves ready. Check back soon."
          />
        )}
      </section>
      </div>
      <div className="promise-strip">
        <div className="container">
          {[
            [
              "chat",
              "Ask by text, voice or photo",
              "In Urdu, English, Punjabi, Sindhi or Pashto",
            ],
            [
              "store",
              "Real Pakistani shopkeepers",
              "Every store has its own page here",
            ],
            [
              "bag",
              "Orders go through Munshi",
              "Questions and orders are handled for you",
            ],
          ].map(([icon, title, text]) => (
            <div key={title}>
              <span className="promise-icon">
                <Icon name={icon as "store" | "bag" | "chat"} size={24} />
              </span>
              <span>
                <strong>{title}</strong>
                <small>{text}</small>
              </span>
            </div>
          ))}
        </div>
      </div>
      <section className="section container">
        <div className="section-heading">
          <div>
            <p className="eyebrow">BROWSE BY DEPARTMENT</p>
            <h2>What are you looking for?</h2>
          </div>
          <Link href="/products" className="text-link">
            Shop everything <Icon name="arrow" size={17} />
          </Link>
        </div>
        {families.length > 0 ? (
          <div className="family-grid">
            {families.map((family) => (
              <Link
                className="family-card reveal"
                href={`/products?family=${family.slug}`}
                key={family.slug}
              >
                {/* A picture area on the category's tint; without a picture, today's icon, larger. */}
                <span className={`family-art tint-${artFor(art, family.slug).tint}`} aria-hidden="true">
                  {artFor(art, family.slug).image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- stored at 600 x 600 WebP; lazy below the fold
                    <img src={artFor(art, family.slug).image!} alt="" width={600} height={600} loading="lazy" decoding="async" />
                  ) : (
                    <span className="family-symbol">{family.symbol}</span>
                  )}
                </span>
                <strong>{family.name}</strong>
                <small>{family.tagline}</small>
                <span className="family-count">
                  {counts.get(family.slug)}{" "}
                  {counts.get(family.slug) === 1 ? "listing" : "listings"}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted">
            Departments appear here as our stores add their listings.
          </p>
        )}
      </section>
      <aside className="container connect-strip">
        <Link href="/connect">
          Have your own website? {NAMES.connect.name} brings Munshi to it <Icon name="arrow" size={16} />
        </Link>
        <small>{NAMES.connect.description}</small>
      </aside>
      {stores.length > 0 && (
        <section className="section container">
          <div className="section-heading">
            <div>
              <p className="eyebrow">THE SHOPS BEHIND THE PRODUCTS</p>
              <h2>Meet the stores.</h2>
            </div>
            <Link className="text-link" href="/stores">
              Browse all stores <Icon name="arrow" size={17} />
            </Link>
          </div>
          <div className="store-rail">
            {stores.map((store) => (
              <Link
                key={store.seller.id}
                href={sellerHref(store.seller.id, store.seller.store_slug)}
                className="store-pill reveal"
              >
                <StoreLogo name={store.seller.store_name} src={store.seller.avatar_url} size={40} />
                <span>
                  <strong>{store.seller.store_name}{onSale.has(store.seller.id) ? <> <span className="sale-on-pill">Sale on</span></> : null}</strong>
                  <small>
                    {store.productCount}{" "}
                    {store.productCount === 1 ? "listing" : "listings"}
                    {store.families[0] ? ` · ${store.families[0]}` : ""}
                  </small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="container seller-callout" id="how-it-works">
        <div>
          <p className="eyebrow">YOUR SHOP. A BIGGER WINDOW.</p>
          <h2>
            You bring the products.
            <br />
            Munshi brings them online.
          </h2>
          <p>
            Send a voice note in Urdu, English, Punjabi, Sindhi or Pashto. Munshi writes the
            listing, checks your photos and puts it on the shelf.
            <br />
            Listing is free, and buyers&rsquo; questions and orders reach you
            through Munshi.
          </p>
          <a
            href={SELL_URL}
            className="btn btn-primary"
            target="_blank"
            rel="noreferrer"
          >
            Start selling on WhatsApp <Icon name="arrow" size={18} />
          </a>
        </div>
        <ol>
          <li>
            <span>01</span>
            <div>
              <strong>Say hello on WhatsApp</strong>
              <p>
                Tell Munshi what you are selling, in your own words — speak or
                type, whichever is easier.
              </p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <strong>Check it over</strong>
              <p>
                Munshi drafts the price, stock and description. You correct
                anything that is off before it goes live.
              </p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <strong>Open your doors</strong>
              <p>
                Publish, and your store gets its own page to share with
                customers anywhere.
              </p>
            </div>
          </li>
        </ol>
      </section>
    </>
  );
}
