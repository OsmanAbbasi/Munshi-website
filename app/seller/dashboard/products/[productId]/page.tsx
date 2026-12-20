import Link from "next/link";
import { notFound } from "next/navigation";
import ProductForm from "../../../../components/seller/ProductForm";
import StatusButton from "../../../../components/seller/StatusButton";
import DeleteButton from "../../../../components/seller/DeleteButton";
import { dashboardPage, type DashboardHome, type Product } from "../../../../../lib/seller/api";
import { errorText } from "../../../../../lib/accounts/text";
import { DASHBOARD_TEXT as T } from "../../../../../lib/seller/text";

type Params = Promise<{ productId: string }>;

export default async function EditProductPage({ params, searchParams }: { params: Params; searchParams: Promise<{ created?: string }> }) {
  const { productId } = await params;
  const { created } = await searchParams;
  const [{ data, error }, home] = await Promise.all([
    dashboardPage<{ product: Product; categories: string[]; max_images: number }>("seller/products/get", { product_id: productId }),
    dashboardPage<DashboardHome>("seller/me"),
  ]);
  if (error === "not_found") notFound();
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const { product } = data;
  const suspended = home.data?.seller.status === "suspended";
  return (
    <>
      <p><Link href="/seller/dashboard/products">← {T.products.back}</Link></p>
      <div className="dashboard-heading">
        <h1>{T.products.editTitle}</h1>
        {suspended ? null : (
          <div className="button-row">
            <StatusButton productId={product.id} status={product.status} />
            {product.status === "inactive" ? <DeleteButton productId={product.id} /> : null}
          </div>
        )}
      </div>
      {created ? <p className="notice" role="status">{T.products.created}</p> : null}
      {suspended ? <p className="form-error">{T.suspended}</p> : null}
      {product.status === "active" ? (
        <p><Link href={`/products/${product.id}`}>{T.products.view} ↗</Link></p>
      ) : <p className="muted">{T.products.unpublishedNote(product.deletes_on ?? null)}</p>}
      <ProductForm product={product} categories={data.categories} maxImages={data.max_images} readOnly={suspended} />
    </>
  );
}
