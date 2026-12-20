"use client";
// Admin: add a website to Munshi's searches. The store list is
// admin-driven: nothing in code changes and nothing is deployed when a store is added.
//   Test connection: auto-detects the platform (WooCommerce, then Shopify, then Wix), or asks for
//                    the "Other website" settings; reports what Munshi could read. Saves nothing.
//   Add website:     saves it switched off. Then, on the store below: Sync now, preview the
//                    products, and turn on WhatsApp search, Konnect and photos separately.
// API keys are write-only: sent once to the catalogue service, which encrypts them.
// The fields are controlled: React resets a form's uncontrolled
// fields after every action, which emptied them after Test connection. They now stay until the
// website is added (then the form clears) or the page is left (nothing was saved).
import { useActionState, useState } from "react";
import { addWebsite, discoverWebsite, probeWebsite, type DiscoverState, type WebsiteState } from "../../admin/actions";
import { errorText } from "../../../lib/accounts/text";

const PLATFORM_NAMES: Record<string, string> = { woocommerce: "WooCommerce", shopify: "Shopify", wix: "Wix, or any site with a product sitemap", html: "Other website (search page)" };
const PROBLEMS: Record<string, string> = {
  not_this_platform: "Not this platform",
  no_products: "Reached, but no products found",
  needs_settings: "Needs the search page path",
  blocked_by_robots: "The site asks robots not to read this",
  blocked: "Blocked by the site (bot check)",
  timeout: "No answer in time",
  connection_failed: "Couldn't connect (try again)",
  credentials_missing: "Needs the store's API keys",
  unsafe_address: "Address not allowed",
  http_401: "Keys refused by the site (401)",
  http_403: "Blocked by the site (403)",
  http_404: "Not found (404)",
  http_429: "The site asked us to slow down (429)",
};

const MARK: Record<string, string> = { ok: "✓", info: "•", warn: "!", fail: "✗" };

const SETTING_NAMES: Record<string, string> = { sitemap_path: "Sitemap path", product_path: "Product link starts with", title_suffix: "Text after product names to remove", search_path: "Search page path" };

const EMPTY: Record<string, string> = {
  base_url: "", display_name: "", aliases: "", mode: "scrape", consumer_key: "", consumer_secret: "", platform: "auto",
  sitemap_path: "", title_suffix: "", search_path: "", product_path: "", test_query: "",
};

export default function AddWebsite() {
  const [probe, runProbe, probing] = useActionState<WebsiteState, FormData>(probeWebsite, {});
  const [added, runAdd, adding] = useActionState<WebsiteState, FormData>(addWebsite, {});
  const [discovered, runDiscover, discovering] = useActionState<DiscoverState, FormData>(discoverWebsite, {});
  const [values, setValues] = useState(EMPTY);
  const [applied, setApplied] = useState(false);
  const [seen, setSeen] = useState(added);
  if (added !== seen) {
    setSeen(added);
    if (added.saved) setValues(EMPTY); // cleared only once the website is saved
  }
  const bind = (name: string) => ({
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  const mode = values.mode;
  const report = probe.report;
  const found = discovered.found;
  const busy = probing || adding || discovering;
  // "Use these settings": fills the form from Find settings; the admin then tests and adds.
  const applyFound = () => {
    if (!found?.settings) return;
    const c = found.settings.adapter_config;
    setValues((v) => ({ ...v, mode: "scrape", platform: found.settings!.platform, sitemap_path: c.sitemap_path || "", product_path: c.product_path || "",
      title_suffix: c.title_suffix || "", search_path: c.search_path || "", test_query: found.test_query || v.test_query }));
    setApplied(true);
  };
  return (
    <section className="dashboard-card">
      <h2>Add a website</h2>
      <p className="muted">
        Add a store&rsquo;s website to Munshi. It is saved switched off: sync it, check the products, then choose where it appears.
        Changes reach WhatsApp search and Konnect within about a minute, with no deploy. Munshi never works around a site that blocks it.
      </p>
      <form className="form-grid admin-form">
        <label>Website link<input className="input" name="base_url" {...bind("base_url")} type="url" placeholder="https://www.example.pk" required maxLength={300} /></label>
        <label>Store name<input className="input" name="display_name" {...bind("display_name")} placeholder="Example Store" maxLength={80} /></label>
        <label>Other names buyers use (comma-separated)<input className="input" name="aliases" {...bind("aliases")} placeholder="example, example store" maxLength={1000} /></label>
        <label>How Munshi reads it
          <select className="input" name="mode" {...bind("mode")}>
            <option value="scrape">Public pages (scrape)</option>
            <option value="api_read">Store&rsquo;s API, read only (WooCommerce keys)</option>
            <option value="api_read_write">Store&rsquo;s API, read and write (WooCommerce keys)</option>
          </select>
        </label>
        {mode !== "scrape" ? (
          <>
            <label>Consumer key<input className="input" name="consumer_key" {...bind("consumer_key")} autoComplete="off" placeholder="ck_..." /></label>
            <label>Consumer secret<input className="input" name="consumer_secret" type="password" autoComplete="new-password" {...bind("consumer_secret")} placeholder="cs_..." /></label>
            <p className="muted">Keys are encrypted by the catalogue service and never shown again.</p>
          </>
        ) : (
          <label>Platform
            <select className="input" name="platform" {...bind("platform")}>
              <option value="auto">Find it automatically</option>
              {Object.entries(PLATFORM_NAMES).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
        )}
        <details open={Boolean(report?.needs_other_settings) || applied}>
          <summary className="muted">&ldquo;Other website&rdquo; settings (when the platform isn&rsquo;t found automatically)</summary>
          <p className="muted">Sites that list products in a sitemap: choose &ldquo;Wix, or any site with a product sitemap&rdquo; and fill the sitemap and product link. Sites with only a search page: choose &ldquo;Other website&rdquo; and fill the search page path (only if the site&rsquo;s robots.txt allows it).</p>
          <label>Sitemap path<input className="input" name="sitemap_path" {...bind("sitemap_path")} placeholder="/sitemap.xml" maxLength={200} /></label>
          <label>Text after product names to remove<input className="input" name="title_suffix" {...bind("title_suffix")} placeholder="Store Name" maxLength={80} /></label>
          <label>Search page path<input className="input" name="search_path" {...bind("search_path")} placeholder="/search?q=" maxLength={200} /></label>
          <label>Product link starts with<input className="input" name="product_path" {...bind("product_path")} placeholder="/product/" maxLength={200} /></label>
          <label>Test search word<input className="input" name="test_query" {...bind("test_query")} placeholder="motor" maxLength={40} /></label>
        </details>
        <div className="admin-row">
          <button className="btn btn-sm btn-ghost" formAction={runDiscover} disabled={busy}>{discovering ? "Looking…" : "Find settings"}</button>
          <button className="btn btn-sm btn-ghost" formAction={runProbe} disabled={busy}>{probing ? "Testing…" : "Test connection"}</button>
          <button className="btn btn-sm btn-primary" formAction={runAdd} disabled={busy}>{adding ? "Saving…" : "Add website"}</button>
        </div>
        {discovered.error ? <p className="form-error" role="alert">{errorText(discovered.error)}</p> : null}
        {probe.error ? <p className="form-error" role="alert">{errorText(probe.error)}</p> : null}
        {added.error ? <p className="form-error" role="alert">{errorText(added.error)}</p> : null}
        {added.saved ? <p className="muted" role="status">{added.message}</p> : null}
      </form>
      {found ? (
        <div className="probe-report" role="status">
          <h3>Settings finder: {found.host}</h3>
          <ul className="finder-notes">
            {found.notes.map((n, i) => <li key={i} className={`finder-${n.status}`}><strong aria-hidden="true">{MARK[n.status]}</strong> {n.text}</li>)}
          </ul>
          {found.settings ? (
            <>
              <table className="admin-table">
                <tbody>
                  <tr><th>Platform to choose</th><td>{PLATFORM_NAMES[found.settings.platform] || found.settings.platform}</td></tr>
                  {Object.entries(found.settings.adapter_config).map(([key, value]) => <tr key={key}><th>{SETTING_NAMES[key] || key}</th><td>{value}</td></tr>)}
                  {found.check ? <tr><th>Check</th><td>{found.check.ok ? `Works: ${found.check.sample.map((p) => `${p.name}${p.price ? ` (${p.price})` : ""}`).join(" · ")}` : PROBLEMS[found.check.error || ""] || found.check.error || "Failed"}</td></tr> : null}
                </tbody>
              </table>
              <button type="button" className="btn btn-sm btn-primary" onClick={applyFound}>Use these settings</button>
              {applied ? <span className="muted"> Filled in above. Add the store name, then Test connection and Add website.</span> : null}
            </>
          ) : null}
        </div>
      ) : null}
      <details className="finder-help">
        <summary>What the settings and reports mean</summary>
        <ul>
          <li><strong>Find settings</strong> reads the site the way Munshi will (its robots.txt, home page, sitemap and one product page) and suggests settings. It then runs a real test read. Nothing is saved.</li>
          <li><strong>Platform</strong>: WooCommerce and Shopify have a public product list Munshi reads directly. &ldquo;Wix, or any site with a product sitemap&rdquo; reads each product page listed in the site&rsquo;s sitemap, which also suits custom-built sites. &ldquo;Other website&rdquo; uses the site&rsquo;s own search page, live, for sites with no sitemap.</li>
          <li><strong>Sitemap path</strong>: the file listing every product page, for example /sitemap.xml.</li>
          <li><strong>Product link starts with</strong>: the part every product link shares, for example /product/. Links outside it (blog, about) are ignored.</li>
          <li><strong>Text after product names to remove</strong>: shops add their name to page titles (&ldquo;Ram 16GB · Store&rdquo;). Munshi removes it.</li>
          <li><strong>Search page path</strong>: the site&rsquo;s search address with the search word left off, for example /search?q=.</li>
          <li><strong>Store&rsquo;s API with keys</strong>: for WooCommerce shops whose public list is switched off. The store creates read-only keys in WooCommerce &gt; Settings &gt; Advanced &gt; REST API.</li>
          <li><strong>Report marks</strong>: ✓ works, • for your information, ! needs attention, ✗ cannot work as it is.</li>
          <li><strong>Blocked by robots.txt or a bot check</strong>: the store has asked robots not to read the site. Munshi respects that and never works around it. It can work if the store allows &ldquo;MunshiProductSearch&rdquo; in robots.txt or in their firewall, or gives API keys.</li>
          <li><strong>Needs JavaScript</strong>: the page is built in the browser, and Munshi does not run JavaScript. It still works if the site has a product sitemap with product details in each page (most do), a public API, or if the store gives API keys.</li>
        </ul>
      </details>
      {report ? (
        <div className="probe-report" role="status">
          <h3>Connection report: {report.host}</h3>
          <p>
            {report.recommended
              ? `Munshi can read this website as ${PLATFORM_NAMES[report.recommended.platform] || report.recommended.platform} (${report.recommended.strategy === "live" ? "searched live" : "synced on a schedule"}).`
              : report.needs_other_settings
                ? "Not WooCommerce, Shopify or Wix. Open “Other website” settings, enter the site’s search page path, and test again."
                : "Munshi couldn't read products from this website with these settings."}
          </p>
          <table className="admin-table">
            <thead><tr><th>Platform</th><th>Result</th><th>Products read</th><th>Examples</th><th>Time</th></tr></thead>
            <tbody>
              {report.results.map((r) => (
                <tr key={r.platform}>
                  <td>{PLATFORM_NAMES[r.platform] || r.platform}</td>
                  <td>{r.ok ? "Works" : PROBLEMS[r.error || ""] || r.error || "Failed"}</td>
                  <td>{r.ok ? `${r.count}${r.more ? "+ (more pages)" : ""}` : "—"}</td>
                  <td>{r.sample.map((p) => `${p.name}${p.price ? ` (${p.price})` : ""}`).join(" · ") || "—"}</td>
                  <td>{(r.ms / 1000).toFixed(1)} s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
