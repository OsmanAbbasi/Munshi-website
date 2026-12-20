import { adminPage, monthParam } from "../../../lib/admin/api";
import { ADMIN_TEXT as T } from "../../../lib/admin/text";
import { errorText } from "../../../lib/accounts/text";
import { formatDate } from "../../../lib/orders/text";
import ActionForm from "../../components/admin/ActionForm";
import { deleteIntegration, saveCredentials, syncIntegration, testIntegration, updateIntegration } from "../actions";
import AddWebsite from "../../components/admin/AddWebsite";
import ProductPreview from "../../components/admin/ProductPreview";
import StrategyFields from "../../components/admin/StrategyFields";
import ImageUpload from "../../components/media/ImageUpload";
import { HealthBadge, LiveCheckLine, type StoreHealth } from "../../components/admin/StoreHealth";

type Integration = {
  id: string; slug: string; display_name: string; base_url: string; platform: string; mode: string; enabled: boolean; search_strategy: string;
  sync_interval_minutes: number; last_sync_at: string | null; last_sync_status: string | null; last_sync_error: string | null; product_count: number; has_credentials: boolean;
  show_on_konnect: boolean; show_images_on_konnect: boolean; show_on_whatsapp: boolean; logo_url?: string | null; show_on_deals?: boolean;
  studio_enabled?: boolean; studio_always_template?: boolean; studio_contacts?: string[];
  aliases: string[]; adapter_config: { product_path?: string; search_path?: string; sitemap_path?: string; title_suffix?: string };
  // Store health: may be absent.
  health?: StoreHealth; health_check_word?: string | null; live_check_at?: string | null; live_check_status?: string | null; live_check_results?: number | null;
};

// Store integrations, the web version of catalog-service/cli/integrations.mjs. Credentials are
// write-only: they are encrypted by the catalogue service and never shown again.
export default async function AdminIntegrations() {
  const { data, error } = await adminPage<{ integrations: Integration[] }>("integrations/list");
  const month = monthParam(undefined);
  return (
    <>
      <h1>{T.nav.integrations}</h1>
      <AddWebsite />
      {!data ? <p className="form-error">{errorText(error)}</p> : !data.integrations.length ? <p className="muted">{T.none}</p> : data.integrations.map((i) => (
        <section key={i.id} id={`store-${i.slug}`} className="dashboard-card">
          <h2>{i.display_name} <span className="muted">({i.slug}, {i.platform})</span>{i.enabled ? null : <span className="order-status">switched off</span>}</h2>
          <p className="muted">
            {i.base_url} · {i.product_count} products · last sync {i.last_sync_at ? formatDate(i.last_sync_at) : "never"} {i.last_sync_status || ""}
            {i.last_sync_error ? ` (${i.last_sync_error})` : ""} · API keys: {i.has_credentials ? "stored" : "none"} ·{" "}
            <a href={`/admin/report?integration_id=${i.id}&month=${month}&format=pdf`}>report (PDF)</a> · <a href={`/admin/report?integration_id=${i.id}&month=${month}&format=csv`}>CSV</a>
          </p>
          <HealthBadge health={i.health} />
          {i.health && i.search_strategy === "live" ? <LiveCheckLine at={i.live_check_at} status={i.live_check_status} results={i.live_check_results} /> : null}
          <ActionForm action={updateIntegration.bind(null, i.id)} submit={T.save} className="admin-row">
            <StrategyFields platform={i.platform} mode={i.mode} strategy={i.search_strategy} />
            <label>Sync every (minutes)<input className="input" name="sync_interval_minutes" type="number" min={15} max={10080} defaultValue={i.sync_interval_minutes} /></label>
            <label>Name<input className="input" name="display_name" defaultValue={i.display_name} maxLength={80} required /></label>
            <label>Other names buyers use (comma-separated)<input className="input" name="aliases" defaultValue={(i.aliases || []).join(", ")} maxLength={1000} placeholder="electro bees, electrobes" /></label>
            <label>Product link starts with<input className="input" name="product_path" defaultValue={i.adapter_config?.product_path || ""} maxLength={200} placeholder="/product/" /></label>
            <label>Search page path (Other website)<input className="input" name="search_path" defaultValue={i.adapter_config?.search_path || ""} maxLength={200} placeholder="/search?q=" /></label>
            <label>Sitemap path<input className="input" name="sitemap_path" defaultValue={i.adapter_config?.sitemap_path || ""} maxLength={200} placeholder="/sitemap.xml" /></label>
            <label>Text after product names to remove<input className="input" name="title_suffix" defaultValue={i.adapter_config?.title_suffix || ""} maxLength={80} /></label>
            {/* Store health: the word live checks search for (live stores every 6 hours). */}
            {i.health ? (
              <label>Health check word (a word this store sells)<input className="input" name="health_check_word" defaultValue={i.health_check_word || ""} maxLength={40} placeholder="motor" /></label>
            ) : null}
            <label className="checkbox"><input type="checkbox" name="enabled" defaultChecked={i.enabled} /> Enabled</label>
            <label className="checkbox"><input type="checkbox" name="show_on_whatsapp" defaultChecked={i.show_on_whatsapp} /> Include in WhatsApp search</label>
            <label className="checkbox"><input type="checkbox" name="show_on_konnect" defaultChecked={i.show_on_konnect} /> Show on Munshi Konnect (the store agreed)</label>
            <label className="checkbox"><input type="checkbox" name="show_images_on_konnect" defaultChecked={i.show_images_on_konnect} /> Show its photos on Konnect</label>
            <label className="checkbox"><input type="checkbox" name="show_on_deals" defaultChecked={i.show_on_deals === true} /> Show its own sales on the Deals page (WooCommerce and Shopify)</label>
            {/* Munshi Studio for this website; its contacts use Studio on WhatsApp. */}
            <label className="checkbox"><input type="checkbox" name="studio_enabled" defaultChecked={i.studio_enabled === true} /> Munshi Studio on for this website</label>
            <label className="checkbox"><input type="checkbox" name="studio_always_template" defaultChecked={i.studio_always_template === true} /> Studio: always use the store&rsquo;s template</label>
            <label>Studio WhatsApp numbers (up to 10, comma-separated)
              <input className="input" name="studio_contacts" defaultValue={(i.studio_contacts || []).map((n) => `+${n}`).join(", ")} maxLength={400} placeholder="+92 3XX XXXXXXX, 03XX XXXXXXX" />
            </label>
            {/* The partner's logo on Konnect results; initials without one. */}
            <ImageUpload purpose="partner_logo" name="logo_url" label="Partner logo on Konnect" initial={i.logo_url || null}
              note="Only for real partners who have agreed. Saved with this form." />
          </ActionForm>
          {i.platform === "woocommerce" ? (
            <ActionForm action={saveCredentials.bind(null, i.id)} submit="Store keys" className="admin-row">
              <input className="input" name="consumer_key" autoComplete="off" placeholder="ck_..." aria-label="Consumer key" />
              <input className="input" name="consumer_secret" type="password" autoComplete="new-password" placeholder="cs_..." aria-label="Consumer secret" />
              {i.has_credentials ? <label className="checkbox"><input type="checkbox" name="clear" /> Remove stored keys</label> : null}
            </ActionForm>
          ) : null}
          <div className="admin-row">
            <ActionForm action={testIntegration.bind(null, i.id)} submit="Test connection" />
            <ActionForm action={syncIntegration.bind(null, i.id)} submit="Sync now" />
          </div>
          <ProductPreview integrationId={i.id} />
          <details>
            <summary className="muted">Delete this store</summary>
            <p className="muted">
              Removes the store, every product Munshi read from it and its stored keys, from WhatsApp search, Konnect and the database.
              This can&rsquo;t be undone. To hide it for a while, untick Enabled instead. Past traffic totals stay as history.
            </p>
            <ActionForm action={deleteIntegration.bind(null, i.id)} submit="Delete store" danger confirm={`Delete ${i.display_name} and its ${i.product_count} products for good?`} className="admin-row">
              <label>Type <strong>{i.slug}</strong> to confirm<input className="input" name="confirm_slug" autoComplete="off" required /></label>
            </ActionForm>
          </details>
        </section>
      ))}
    </>
  );
}
