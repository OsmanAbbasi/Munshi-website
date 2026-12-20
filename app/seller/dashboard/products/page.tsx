import Link from "next/link";
import { dashboardPage, type Product } from "../../../../lib/seller/api";
import { errorText } from "../../../../lib/accounts/text";
import { DASHBOARD_TEXT as T } from "../../../../lib/seller/text";
import StatusButton from "../../../components/seller/StatusButton";

type Search = { q?: string; status?: string; page?: string; deleted?: string };

export default async function DashboardProductsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const status = params.status === "active" || params.status === "inactive" ? params.status : null;
  const page = Math.max(1, Math.min(999, Number.parseInt(params.page || "1", 10) || 1));
  const query = (params.q || "").slice(0, 80);
  const { data, error } = await dashboardPage<{ products: Product[]; total: number; page: number; page_size: number }>("seller/products/list", { query, status, page });
  const link = (changes: Partial<Search>) => {
    const next = new URLSearchParams();
    const merged = { q: query, status: status || "", page: "", deleted: "", ...changes };
    for (const [key, value] of Object.entries(merged)) if (value) next.set(key, String(value));
    return `/seller/dashboard/products${next.size ? `?${next}` : ""}`;
  };
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  return (
    <>
      <div className="dashboard-heading">
        <h1>{T.products.title}</h1>
        <Link className="btn btn-primary" href="/seller/dashboard/products/new">{T.products.add}</Link>
      </div>
      {params.deleted ? <p className="notice" role="status">{params.deleted === "kept" ? T.products.deletedKept : T.products.deleted}</p> : null}
      {status === "inactive" ? <p className="muted">{T.products.autoDelete}</p> : null}
      <form className="dashboard-search" role="search">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <input className="input" name="q" defaultValue={query} placeholder={T.products.search} aria-label={T.products.search} maxLength={80} />
      </form>
      <nav className="tabs" aria-label={T.products.title}>
        <Link href={link({ status: "" })} aria-current={!status ? "page" : undefined}>{T.products.all}</Link>
        <Link href={link({ status: "active" })} aria-current={status === "active" ? "page" : undefined}>{T.products.active}</Link>
        <Link href={link({ status: "inactive" })} aria-current={status === "inactive" ? "page" : undefined}>{T.products.inactive}</Link>
      </nav>
      {!data ? <p className="form-error">{errorText(error)}</p> : data.products.length === 0 ? <p className="muted">{T.products.none}</p> : (
        <ul className="dashboard-products">
          {data.products.map((product) => (
            <li key={product.id}>
              {product.image_urls?.[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.image_urls[0]} alt="" loading="lazy" />
              ) : <span className="thumb-empty" aria-hidden="true" />}
              <div>
                <Link href={`/seller/dashboard/products/${product.id}`}><strong>{product.product_name}</strong></Link>
                <p className="muted">
                  Rs {product.retail_price || "-"} · {T.products.stock(product.quantity)} · {product.status === "active" ? T.products.active : T.products.inactive}
                </p>
                {product.status === "inactive" && product.deletes_on ? <p className="deletes-on">{T.products.deletesOn(product.deletes_on)}</p> : null}
              </div>
              <div className="button-row">
                {product.status === "inactive" ? <StatusButton productId={product.id} status="inactive" label={T.products.restore} /> : null}
                <Link className="btn btn-ghost btn-sm" href={`/seller/dashboard/products/${product.id}`}>{T.products.edit}</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && pages > 1 ? (
        <nav className="page-numbers" aria-label="Pages">
          {Array.from({ length: Math.min(pages, 20) }, (_, i) => i + 1).map((n) => (
            <Link key={n} className="btn btn-ghost btn-sm" href={link({ page: String(n) })} aria-current={n === page ? "page" : undefined}>{n}</Link>
          ))}
        </nav>
      ) : null}
    </>
  );
}
