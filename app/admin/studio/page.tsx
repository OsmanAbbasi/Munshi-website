// Munshi Studio for admins. Service usage, the settings, the default limits by
// store type, and the stores with their switches, final limits (after the rules are applied) and their own limits.
// Limits are worked out on every request, so a change applies to the next request.
import Link from "next/link";
import { adminPage } from "../../../lib/admin/api";
import { errorText } from "../../../lib/accounts/text";
import type { StudioAdminData, StudioStore } from "../../../lib/admin/studio";
import { StudioDefaultsTable, StudioServiceUsage, StudioSettingsForm, StudioStoreCard } from "../../components/admin/StudioAdmin";

export default async function AdminStudio({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const query = q.trim().slice(0, 80);
  const [{ data, error }, found] = await Promise.all([
    adminPage<StudioAdminData>("studio"),
    query.length >= 2 ? adminPage<{ stores: StudioStore[] }>("studio/stores", { query }) : Promise.resolve(null),
  ]);
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const stores = found ? found.data?.stores ?? [] : data.stores;
  return (
    <>
      <h1>Munshi Studio</h1>
      <p><Link className="btn btn-outline btn-sm" href="/admin/studio/gallery">Gallery: the last 7 days of pictures</Link></p>
      <div className="studio-admin-grid">
        <StudioServiceUsage data={data} />
      </div>
      <StudioSettingsForm settings={data.studio.settings} />
      <StudioDefaultsTable defaults={data.studio.defaults} />
      <section className="dashboard-card" aria-labelledby="studio-stores">
        <h2 id="studio-stores">Stores</h2>
        <p className="muted">
          {query.length >= 2 ? <>Stores whose name contains &ldquo;{query}&rdquo;. <Link href="/admin/studio">Show stores using Studio</Link></>
            : "Stores with Studio on, their own limits, or use today. Search to find any other store."}
          {" "}Each shows its final limits today: its own limit, else its type&rsquo;s default.
        </p>
        <form className="admin-search">
          <input className="input" name="q" defaultValue={query} minLength={2} maxLength={80} placeholder="Store name" aria-label="Search stores by name" />
          <button className="btn btn-sm btn-primary">Search</button>
        </form>
        {found && !found.data ? <p className="form-error">{errorText(found.error)}</p> : null}
        {stores.length ? <ul className="studio-admin-stores">{stores.map((s) => <StudioStoreCard key={`${s.kind}:${s.id}`} store={s} />)}</ul> : <p className="muted">No stores.</p>}
      </section>
    </>
  );
}
