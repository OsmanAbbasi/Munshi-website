import Link from "next/link";
import ProductForm from "../../../../components/seller/ProductForm";
import { dashboardPage, type DashboardHome } from "../../../../../lib/seller/api";
import { PRODUCT_CATEGORIES } from "../../../../../lib/seller/categories";
import { PHOTO_LIMITS } from "../../../../../lib/seller/photo-rules";
import { DASHBOARD_TEXT as T } from "../../../../../lib/seller/text";

export default async function NewProductPage() {
  const { data } = await dashboardPage<DashboardHome>("seller/me");
  const suspended = data?.seller.status === "suspended";
  return (
    <>
      <p><Link href="/seller/dashboard/products">← {T.products.back}</Link></p>
      <h1>{T.products.newTitle}</h1>
      {suspended ? <p className="form-error">{T.suspended}</p> : <ProductForm categories={PRODUCT_CATEGORIES} maxImages={PHOTO_LIMITS.maxProductPhotos} />}
    </>
  );
}
