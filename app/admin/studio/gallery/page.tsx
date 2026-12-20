// The last 7 days of Studio pictures and AI pictures, by store and source, newest
// first. "Remove picture" (with a reason) takes it out of every listing that uses it, deletes the files and shows the
// store a notice on its dashboard. Previews are short-lived links made by the catalogue service.
import Link from "next/link";
import { adminPage } from "../../../../lib/admin/api";
import { errorText } from "../../../../lib/accounts/text";
import { GALLERY_SOURCES, type GalleryData, type StudioAdminData } from "../../../../lib/admin/studio";
import { StudioGalleryGrid } from "../../../components/admin/StudioAdmin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminStudioGallery({ searchParams }: { searchParams: Promise<{ store?: string; source?: string; before?: string }> }) {
  const { store = "", source = "all", before = "" } = await searchParams;
  const [kind, storeId] = store.split(":");
  const chosen = (kind === "seller" || kind === "integration") && UUID.test(storeId || "") ? { store_kind: kind, store_id: storeId } : {};
  const src = GALLERY_SOURCES[source] ? source : "all";
  const [{ data, error }, overview] = await Promise.all([
    adminPage<GalleryData>("studio/gallery", { ...chosen, source: src, ...(before && Number.isFinite(Date.parse(before)) ? { before } : {}) }),
    adminPage<StudioAdminData>("studio"),
  ]);
  const stores = overview.data?.stores ?? [];
  const more = data?.next ? `/admin/studio/gallery?${new URLSearchParams({ ...(store ? { store } : {}), source: src, before: data.next })}` : null;
  return (
    <>
      <p><Link href="/admin/studio">← Munshi Studio</Link></p>
      <h1>Studio gallery</h1>
      <p className="muted">The last 7 days of Studio pictures and AI pictures, newest first. Files are deleted after 7 days.</p>
      <form className="admin-search studio-gallery-filters">
        <label>Store
          <select className="input" name="store" defaultValue={store}>
            <option value="">All stores</option>
            {stores.map((s) => <option key={`${s.kind}:${s.id}`} value={`${s.kind}:${s.id}`}>{s.name}{s.kind === "integration" ? " (website)" : ""}</option>)}
          </select>
        </label>
        <label>Source
          <select className="input" name="source" defaultValue={src}>
            {Object.entries(GALLERY_SOURCES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <button className="btn btn-sm btn-primary">Show</button>
      </form>
      {before ? <p><Link href={`/admin/studio/gallery?${new URLSearchParams({ ...(store ? { store } : {}), source: src })}`}>← Newest</Link></p> : null}
      {!data ? <p className="form-error">{errorText(error)}</p> : <StudioGalleryGrid items={data.items} />}
      {more ? <p><Link className="btn btn-outline btn-sm" href={more}>Older pictures</Link></p> : null}
    </>
  );
}
