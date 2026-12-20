import { after } from "next/server";
import { getDescriptionMatches, getProducts } from "../../lib/catalog";
import { filterProducts, firstParam, type SearchParams } from "../../lib/catalog-model";
import { recordSearch, requestIp, shouldRecord } from "../../lib/traffic";
import ProductsContent from "./ProductsContent";
import { familyFromSlug, presentSubcategories } from "../../lib/taxonomy";
import { marketplaceMeta } from "../../lib/seo";
import type { Metadata } from "next";

// Category pages (?family=, &sub=) get their own title, description and canonical; searches are not indexed.
export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const [params, result] = await Promise.all([searchParams, getProducts()]);
  return marketplaceMeta(params, result.data);
}
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [params, result] = await Promise.all([searchParams, getProducts()]);
  const search = firstParam(params.search).trim();
  // Lists carry no descriptions: a search also asks which products' descriptions have the words.
  const matches = search ? await getDescriptionMatches(search) : undefined;
  // A search (first page only) with the products shown, after the page is sent.
  if (search && !result.error && ["", "1"].includes(firstParam(params.page))) {
    const shown = filterProducts(result.data, params, matches);
    const ip = await requestIp();
    if (await shouldRecord(ip)) after(() => recordSearch(search, shown, ip));
  }
  // A category page is headed with its own name (unsearched views only; a search keeps the marketplace heading).
  const family = search ? null : familyFromSlug(firstParam(params.family));
  const sub = family ? firstParam(params.sub).trim() : "";
  const heading = family ? (sub && presentSubcategories(result.data, family.slug).includes(sub) ? sub : family.name) : null;
  return (
    <>
      <div className="page-intro">
        <div className="container">
          <p className="eyebrow">EVERY STORE, ONE PLACE</p>
          <h1>{heading ? `${heading}.` : "The marketplace."}</h1>
          <p>{heading ? `${heading} from independent Pakistani stores.` : "Products from independent Pakistani stores."}</p>
        </div>
      </div>
      <ProductsContent
        products={result.data}
        params={params}
        descriptionMatches={matches}
        error={result.error}
      />
    </>
  );
}
