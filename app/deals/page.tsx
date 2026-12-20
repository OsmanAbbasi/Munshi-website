import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProducts } from "../../lib/catalog";
import { paginate } from "../../lib/catalog-model";
import { FAMILIES, placeProduct } from "../../lib/taxonomy";
import { dealRanks, dealsEnabled, konnectDeals } from "../../lib/deals";
import { applyFilters, biggest, endingSoon, filtered, joinDeals, parseFilters, storesOnSale } from "../../lib/deals-model";
import { getPromoSlots } from "../../lib/promo";
import { pageMeta } from "../../lib/seo";
import ProductGrid from "../components/ProductGrid";
import Pagination from "../components/Pagination";
import CatalogError from "../components/CatalogError";
import PromoCarousel from "../components/promo/PromoCarousel";
import { KonnectDealCard, StoreDealCard } from "../components/DealCards";

export const metadata: Metadata = pageMeta({ path: "/deals", title: "Deals and sales in Pakistan", description: "Sales from Pakistani stores on Munshi Mart, and partner websites' own sales." });
export const dynamic = "force-dynamic";

type Params = Record<string, string | string[] | undefined>;

// The Deals page (only while marketplace_settings.deals_page_enabled is on; "not found" otherwise).
// Ranking from the database (tier: Featured and Verified, Featured, Verified, others; then biggest discount; then
// newest sale; stores with 2 or more lost-dispute strikes left out). Without filters: Ending soon, Biggest discounts,
// Stores on sale, Deals from partner websites, All deals.
export default async function DealsPage({ searchParams }: { searchParams: Promise<Params> }) {
  if (!(await dealsEnabled())) notFound();
  const params = await searchParams;
  const f = parseFilters(params);
  const [{ data, error }, slots, partners] = await Promise.all([getProducts(), getPromoSlots(), konnectDeals()]);
  const deals = joinDeals(await dealRanks(data), data);
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const familyOf = (p: Parameters<typeof placeProduct>[0]) => placeProduct(p).family.slug;
  const list = applyFilters(deals, f, familyOf, now);
  const families = FAMILIES.filter((fam) => deals.some((d) => familyOf(d.product) === fam.slug));
  const page = paginate(list, { page: String(f.page) });
  const plain = !filtered(f);
  const showPartners = (plain || f.partner) && partners.length > 0 && !f.family && !f.bulk && !f.soon;
  const partnerList = partners.filter((d) => d.percent_off >= f.min);
  return (
    <div className="container section deals-page">
      <header className="section-heading">
        <div>
          <p className="eyebrow">ON SALE NOW</p>
          <h1>Deals</h1>
          <p className="muted">Sales from Pakistani stores on Munshi Mart. Prices are the stores&rsquo; own; sales end on time.</p>
        </div>
      </header>
      {slots.deals_main.length ? (
        <div className="deals-banner"><PromoCarousel slides={slots.deals_main} label="Deals" ratio="2 / 1" phoneRatio={slots.deals_main.some((s) => s.imageMobile) ? "1 / 1" : "2 / 1"} loadFirst /></div>
      ) : null}
      <form className="deals-filters" action="/deals" aria-label="Filter deals">
        <label>Category
          <select className="input" name="family" defaultValue={f.family}>
            <option value="">All</option>
            {families.map((fam) => <option key={fam.slug} value={fam.slug}>{fam.name}</option>)}
          </select>
        </label>
        <label>At least
          <select className="input" name="min" defaultValue={f.min ? String(f.min) : ""}>
            <option value="">Any discount</option>
            {[10, 20, 30, 50].map((m) => <option key={m} value={m}>{m}% off</option>)}
          </select>
        </label>
        <label>Sort
          <select className="input" name="sort" defaultValue={f.sort}>
            <option value="recommended">Recommended</option>
            <option value="discount">Biggest discount</option>
            <option value="ending">Ending soon</option>
            <option value="price">Lowest price</option>
          </select>
        </label>
        <label className="checkbox"><input type="checkbox" name="soon" value="1" defaultChecked={f.soon} /> Ending within 48 hours</label>
        <label className="checkbox"><input type="checkbox" name="bulk" value="1" defaultChecked={f.bulk} /> Bulk offers</label>
        <label className="checkbox"><input type="checkbox" name="partner" value="1" defaultChecked={f.partner} /> Partner websites only</label>
        <button className="btn btn-primary btn-sm">Show deals</button>
        {!plain ? <Link className="text-link" href="/deals">Clear</Link> : null}
      </form>
      {error ? <CatalogError message={error} retryHref="/deals" /> : null}
      {plain && !error ? (
        <>
          {endingSoon(deals, now).length ? (
            <section className="deals-section" aria-labelledby="ending-soon"><h2 id="ending-soon">Ending soon</h2><ProductGrid products={endingSoon(deals, now).map((d) => d.product)} /></section>
          ) : null}
          {deals.length ? (
            <section className="deals-section" aria-labelledby="biggest"><h2 id="biggest">Biggest discounts</h2><ProductGrid products={biggest(deals).map((d) => d.product)} /></section>
          ) : null}
          {storesOnSale(deals).length ? (
            <section className="deals-section" aria-labelledby="stores-on-sale"><h2 id="stores-on-sale">Stores on sale</h2>
              <div className="deal-store-grid">{storesOnSale(deals).map((s) => <StoreDealCard key={s.seller.id} store={s} />)}</div>
            </section>
          ) : null}
        </>
      ) : null}
      {showPartners && partnerList.length ? (
        <section className="deals-section" aria-labelledby="partner-deals">
          <h2 id="partner-deals">Deals from partner websites</h2>
          <p className="muted">Bought on each store&rsquo;s own website. Prices and stock are as shown there when we last checked.</p>
          <div className="konnect-deal-grid">{partnerList.slice(0, f.partner ? 200 : 8).map((d) => <KonnectDealCard key={`${d.store}-${d.title}`} deal={d} now={now} />)}</div>
        </section>
      ) : null}
      {!f.partner ? (
        <section className="deals-section" aria-labelledby="all-deals">
          <h2 id="all-deals">{plain ? "All deals" : "Deals"} <small className="muted">{list.length}</small></h2>
          <ProductGrid products={page.items.map((d) => d.product)} emptyMessage="No deals match these filters right now." resetHref="/deals" />
          <Pagination page={page} basePath="/deals" params={params} />
        </section>
      ) : null}
    </div>
  );
}
