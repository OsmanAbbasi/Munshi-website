"use client";
// Mode and Search for a store card: choices the store's platform
// cannot serve are greyed out and explained. The catalogue service refuses them too
// (SUPPORTED in catalog-service/src/admin.js; keep the two tables the same).
import { useState } from "react";

const SUPPORTED: Record<string, Record<string, string[]>> = {
  woocommerce: { scrape: ["synced", "live"], api_read: ["synced"], api_read_write: ["synced"] },
  shopify: { scrape: ["synced", "live"] },
  wix: { scrape: ["synced"] },
  html: { scrape: ["live"] },
};
const MODE_NAMES: Record<string, string> = { scrape: "scrape", api_read: "api_read", api_read_write: "api_read_write" };
const HELP: Record<string, string> = {
  woocommerce: "WooCommerce: synced or live with public pages; synced only with API keys. Synced gives prices, stock and photos.",
  shopify: "Shopify: synced or live. Use live only if the store blocks its product list (like Digilog).",
  wix: "Sitemap store: synced only. Each product page is read on the schedule.",
  html: "Search-page store: live only. Results have names and links, no prices or photos.",
};

export default function StrategyFields({ platform, mode, strategy }: { platform: string; mode: string; strategy: string }) {
  const [m, setM] = useState(mode);
  const [s, setS] = useState(strategy);
  const modes = SUPPORTED[platform] || {};
  const strategies = modes[m] || [];
  const unsupported = !strategies.includes(s);
  return (
    <>
      <label>Mode
        <select className="input" name="mode" value={m} onChange={(e) => {
          const next = e.target.value; setM(next);
          // Move Search to a supported choice when the mode allows only one.
          const allowed = modes[next] || [];
          if (allowed.length === 1) setS(allowed[0]);
        }}>
          {Object.keys(MODE_NAMES).map((value) => (
            <option key={value} value={value} disabled={!modes[value] && value !== mode}>{MODE_NAMES[value]}{modes[value] ? "" : " (not for this platform)"}</option>
          ))}
        </select>
      </label>
      <label>Search
        <select className={`input${unsupported ? " input-invalid" : ""}`} name="search_strategy" value={s} onChange={(e) => setS(e.target.value)} aria-invalid={unsupported}>
          {["synced", "live"].map((value) => (
            <option key={value} value={value} disabled={!strategies.includes(value) && value !== strategy}>{value}{strategies.includes(value) ? "" : " (not supported)"}</option>
          ))}
        </select>
      </label>
      <p className={unsupported ? "form-error strategy-help" : "muted strategy-help"}>
        {unsupported ? `“${s}” does not work for this store, so it shows no results. ` : ""}{HELP[platform] || ""}
      </p>
    </>
  );
}
