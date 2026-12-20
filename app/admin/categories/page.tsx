import { adminPage } from "../../../lib/admin/api";
import { errorText } from "../../../lib/accounts/text";
import { FAMILIES } from "../../../lib/taxonomy";
import CategoryArtAdmin, { type ArtRow } from "../../components/admin/CategoryArtAdmin";

// Pictures and tints for the homepage category cards and chips. Admins only.
export default async function Categories() {
  const { data, error } = await adminPage<{ art: ArtRow[] }>("categories");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  return (
    <>
      <h1>Categories</h1>
      <CategoryArtAdmin families={FAMILIES.map(({ slug, name, tagline, symbol }) => ({ slug, name, tagline, symbol }))} art={data.art} />
    </>
  );
}
