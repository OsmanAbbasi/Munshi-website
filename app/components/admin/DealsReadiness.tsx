// The Deals page switch, the partner deals switch and the readiness card (admin Sales page).
import ActionForm from "./ActionForm";
import { setDealsSwitch } from "../../admin/actions";

export type Readiness = { active_sales: number; stores_with_sale: number; products_on_sale: number; konnect_deals: number; deals_page_enabled: boolean; deals_include_konnect: boolean };

export default function DealsReadiness({ r }: { r: Readiness }) {
  return (
    <section className="dashboard-card deals-readiness">
      <h2>Deals page <span className={`badge ${r.deals_page_enabled ? "badge-success" : "badge-neutral"}`}>{r.deals_page_enabled ? "On" : "Off"}</span></h2>
      <ul className="readiness-figures">
        <li><strong>{r.active_sales}</strong> active sales</li>
        <li><strong>{r.stores_with_sale}</strong> stores with a sale</li>
        <li><strong>{r.products_on_sale}</strong> products on sale</li>
        <li><strong>{r.konnect_deals}</strong> Konnect deals available</li>
      </ul>
      <p className="muted">Suggested: switch on when at least 5 stores have a sale. While it is off, /deals is not found, there is no menu link or chip, it is not in the sitemap, and banners can&rsquo;t link to it.</p>
      <div className="admin-row">
        <ActionForm action={setDealsSwitch.bind(null, "deals_page_enabled", !r.deals_page_enabled)} submit={r.deals_page_enabled ? "Switch the Deals page off" : "Switch the Deals page on"} danger={r.deals_page_enabled} />
        <ActionForm action={setDealsSwitch.bind(null, "deals_include_konnect", !r.deals_include_konnect)} submit={r.deals_include_konnect ? "Hide partner websites' deals" : "Show partner websites' deals"} />
      </div>
      <p className="muted">Partner deals come from stores marked &ldquo;Show its own sales on the Deals page&rdquo; in Store integrations.</p>
    </section>
  );
}
