import { adminPage } from "../../../lib/admin/api";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";
import ActionForm from "../../components/admin/ActionForm";
import { saveSearchLimits, setFeatured } from "../actions";

type Row = { id: string; featured_rank: number | null; featured_until: string | null };
type Data = {
  limits: { personal: { munshi: number; external: number }; group: { munshi: number; external: number } };
  stores: (Row & { slug: string; display_name: string; enabled: boolean; show_on_whatsapp: boolean; show_on_konnect: boolean })[];
  sellers: (Row & { store_name: string; paused_until: string | null; search_penalty: boolean })[];
};

function FeaturedForm({ kind, row, name }: { kind: "store" | "seller"; row: Row; name: string }) {
  return (
    <ActionForm action={setFeatured.bind(null, kind, row.id)} submit={row.featured_rank ? "Update" : "Feature"} className="featured-form">
      <strong>{name}</strong>
      <input className="input" name="rank" type="number" min={1} max={99} defaultValue={row.featured_rank ?? ""} placeholder="Order (1 first)" aria-label={`Featured order for ${name}`} />
      <input className="input" name="until" type="date" defaultValue={row.featured_until ? row.featured_until.slice(0, 10) : ""} aria-label={`End date for ${name}`} />
      {row.featured_rank ? <span className="muted">{row.featured_until ? `until ${formatDate(row.featured_until)}` : "no end date"} · empty order removes it</span> : null}
    </ActionForm>
  );
}

// How many results WhatsApp search shows before "View all on Munshi Konnect", and
// featured stores (first within the same match quality, on WhatsApp and Konnect, with a small tag).
export default async function SearchSettings() {
  const { data, error } = await adminPage<Data>("search");
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  const featuredStores = data.stores.filter((s) => s.featured_rank).sort((a, b) => (a.featured_rank || 0) - (b.featured_rank || 0));
  const featuredSellers = data.sellers.filter((s) => s.featured_rank).sort((a, b) => (a.featured_rank || 0) - (b.featured_rank || 0));
  return (
    <>
      <h1>Search and featured</h1>
      <section className="dashboard-card">
        <h2>WhatsApp results shown</h2>
        <p className="muted">Munshi and external results are separate sections. More matches go to &ldquo;View all on Munshi Konnect&rdquo;. 1 to 10 each.</p>
        <ActionForm action={saveSearchLimits} submit="Save">
          <label>Personal chat: Munshi results<input className="input" name="wa_munshi_personal" type="number" min={1} max={10} defaultValue={data.limits.personal.munshi} /></label>
          <label>Personal chat: external results<input className="input" name="wa_external_personal" type="number" min={1} max={10} defaultValue={data.limits.personal.external} /></label>
          <label>Groups: Munshi results<input className="input" name="wa_munshi_group" type="number" min={1} max={10} defaultValue={data.limits.group.munshi} /></label>
          <label>Groups: external results<input className="input" name="wa_external_group" type="number" min={1} max={10} defaultValue={data.limits.group.external} /></label>
        </ActionForm>
      </section>
      <section className="dashboard-card">
        <h2>Featured</h2>
        <p className="muted">
          Featured stores come first among matching products of the same quality (exact matches always before closest ones), on WhatsApp and Munshi Konnect,
          with a small &ldquo;Featured&rdquo; tag. They never add products that don&rsquo;t match, and never join a search for another named store.
          A suspended, banned or lower-ranked store stops counting until that ends. Leave the order empty to stop featuring.
        </p>
        <p>
          Now featured: {featuredStores.length + featuredSellers.length
            ? [...featuredStores.map((s) => `${s.featured_rank}. ${s.display_name}`), ...featuredSellers.map((s) => `${s.featured_rank}. ${s.store_name} (Munshi Mart)`)].join(" · ")
            : "none"}
        </p>
        <h3>External websites</h3>
        {data.stores.map((s) => <FeaturedForm key={s.id} kind="store" row={s} name={`${s.display_name}${s.enabled ? "" : " (switched off)"}`} />)}
        <h3>Munshi Mart stores</h3>
        {data.sellers.length ? data.sellers.map((s) => <FeaturedForm key={s.id} kind="seller" row={s} name={s.store_name} />) : <p className="muted">No active stores.</p>}
      </section>
    </>
  );
}
