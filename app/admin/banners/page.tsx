import { adminPage } from "../../../lib/admin/api";
import { errorText } from "../../../lib/accounts/text";
import { FAMILIES } from "../../../lib/taxonomy";
import BannerAdmin, { type BannerData } from "../../components/admin/BannerAdmin";

// Homepage banner slots and slides. Admins only (the layout and the service check).
export default async function Banners() {
  const { data, error } = await adminPage<BannerData>("promo");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  return (
    <>
      <h1>Homepage banners</h1>
      <BannerAdmin data={data} families={FAMILIES.map((f) => ({ slug: f.slug, name: f.name }))} />
    </>
  );
}
