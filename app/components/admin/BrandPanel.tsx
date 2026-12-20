// One store's logo and cover for admins (remove with a reason the store sees on its
// dashboard) and Featured. Featured is admin-controlled for now.
import { adminPage } from "../../../lib/admin/api";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";
import ActionForm from "./ActionForm";
import { removeStoreBrand, setFeatured } from "../../admin/actions";

export type Brand = { logo_url: string | null; cover_url: string | null; featured_rank: number | null; featured_until: string | null; featured_note: string | null; verified: boolean };

export default async function BrandPanel({ sellerId, storeName }: { sellerId: string; storeName: string }) {
  const { data, error } = await adminPage<Brand>("store-brand", { seller_id: sellerId });
  if (!data) return <p className="form-error">{errorText(error)}</p>;
  return <BrandPanelView sellerId={sellerId} storeName={storeName} data={data} />;
}

/** The panel itself (also drawn with mock data by the development preview). */
export function BrandPanelView({ sellerId, storeName, data }: { sellerId: string; storeName: string; data: Brand }) {
  // Rendered per request (admin pages are dynamic), so "now" is this request's time.
  // eslint-disable-next-line react-hooks/purity
  const featured = data.featured_rank !== null && (!data.featured_until || Date.parse(data.featured_until) > Date.now());
  return (
    <section className="dashboard-card brand-panel">
      <h2>Logo, cover and Featured</h2>
      <div className="brand-panel-pictures">
        {(["logo", "cover"] as const).map((what) => {
          const url = what === "logo" ? data.logo_url : data.cover_url;
          return (
            <div key={what} className={`brand-panel-${what}`}>
              <h3>{what === "logo" ? "Logo" : "Cover"}</h3>
              {/* eslint-disable-next-line @next/next/no-img-element -- the store's own uploaded picture */}
              {url ? <img src={url} alt={`${storeName} ${what}`} /> : <p className="muted">None.</p>}
              {url ? (
                <ActionForm action={removeStoreBrand.bind(null, sellerId, what)} submit={`Remove ${what}`} danger confirm={`Remove this store's ${what}? The store sees your reason.`}>
                  <input className="input" name="reason" required minLength={3} maxLength={300} placeholder="Reason the store will see" aria-label={`Reason for removing the ${what}`} />
                </ActionForm>
              ) : null}
            </div>
          );
        })}
      </div>
      <h3>Featured {featured ? <span className="badge badge-success">Featured now</span> : <span className="badge badge-neutral">Not featured</span>} {data.verified ? <span className="badge badge-primary">Verified</span> : null}</h3>
      <p className="muted">
        Featured stores come first on Meet the stores (with Verified stores, in the order Featured and Verified, Featured, Verified, others) and, as before, among matching
        search results on WhatsApp and Konnect. Leave the order empty to stop featuring.{data.featured_until ? ` Ends ${formatDate(data.featured_until)}.` : ""}
      </p>
      <ActionForm action={setFeatured.bind(null, "seller", sellerId)} submit={data.featured_rank ? "Update" : "Feature"} className="featured-form">
        <input className="input" name="rank" type="number" min={1} max={99} defaultValue={data.featured_rank ?? ""} placeholder="Order (1 first)" aria-label="Featured order" />
        <input className="input" name="until" type="date" defaultValue={data.featured_until ? data.featured_until.slice(0, 10) : ""} aria-label="End date" />
        <input className="input" name="note" maxLength={300} defaultValue={data.featured_note ?? ""} placeholder="Internal note (admins only)" aria-label="Internal note" />
      </ActionForm>
    </section>
  );
}
