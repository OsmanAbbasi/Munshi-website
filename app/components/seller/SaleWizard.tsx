"use client";
// "Create sale" in five steps: 1 name and type, 2 what is on sale (whole store, categories, or chosen
// products with their own values), 3 start and end (the end defaults to the longest allowed), 4 preview (3 sample
// products as buyers will see them, and the products skipped and why), 5 confirm. The database checks every rule;
// this screen shows its answers. Every step is a form section reachable by keyboard.
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import SaleTag from "../SaleTag";
import { errorText } from "../../../lib/accounts/text";
import { formatPrice } from "../../../lib/catalog-model";
import { findProducts, previewSale, saveSale } from "../../seller/dashboard/sales-actions";
import { HELP_TEXT, REASON_TEXT, SCOPE_TEXT, TYPE_TEXT, fromLocalInput, toLocalInput, type SaleAnswer, type SaleDetail, type SaleInput, type SaleLimits, type SaleScope, type SaleType } from "../../../lib/seller/sales";

type Chosen = { product_id: string; name: string; price: number | null; value: string };
type Props = { categories: string[]; limits: SaleLimits; source: SaleDetail | null; mode: "new" | "edit" | "copy";
  /** Development preview only: open on a step with an example answer. */
  initialStep?: number; initialPreview?: SaleAnswer | null };
const STEPS = ["Name and type", "What is on sale", "Dates", "Preview", "Confirm"];

export default function SaleWizard({ categories, limits, source, mode, initialStep = 0, initialPreview = null }: Props) {
  const router = useRouter();
  const s = source?.sale;
  const [step, setStep] = useState(initialStep);
  const [name, setName] = useState(s ? (mode === "copy" ? `${s.name}`.slice(0, 40) : s.name) : "");
  const [type, setType] = useState<SaleType>(s?.type || "percent");
  const [value, setValue] = useState(s?.default_value != null ? String(Number(s.default_value)) : "");
  const [bulkQty, setBulkQty] = useState(s?.bulk_min_qty ? String(s.bulk_min_qty) : "3");
  const [bulkPct, setBulkPct] = useState(s?.bulk_percent ? String(s.bulk_percent) : "10");
  const [scope, setScope] = useState<SaleScope>(s?.scope || "all");
  const [chosenCats, setChosenCats] = useState<string[]>(source?.categories || []);
  const [chosen, setChosen] = useState<Chosen[]>(source?.items.map((i) => ({ product_id: i.product_id, name: i.name || "Product", price: i.price, value: i.value ? String(Number(i.value)) : "" })) || []);
  const [starts, setStarts] = useState(mode === "edit" ? toLocalInput(s?.starts_at) : "");
  const [ends, setEnds] = useState(mode === "edit" ? toLocalInput(s?.ends_at) : "");
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ id: string; product_name: string; retail_price: string | null }[] | null>(null);
  const [preview, setPreview] = useState<SaleAnswer | null>(initialPreview);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const effectiveScope: SaleScope = type === "fixed_price" ? "products" : scope;

  const input = useMemo<SaleInput>(() => ({
    ...(mode === "edit" && s ? { id: s.id } : {}),
    name, type, scope: effectiveScope,
    ...(type === "bulk" ? { bulk_min_qty: bulkQty, bulk_percent: bulkPct } : type !== "fixed_price" && value ? { default_value: value } : {}),
    starts_at: fromLocalInput(starts), ends_at: fromLocalInput(ends),
    ...(effectiveScope === "categories" ? { categories: chosenCats } : {}),
    ...(effectiveScope === "products" ? { items: chosen.map((c) => ({ product_id: c.product_id, ...(c.value && type !== "bulk" ? { value: c.value } : {}) })) } : {}),
  }), [mode, s, name, type, effectiveScope, bulkQty, bulkPct, value, starts, ends, chosenCats, chosen]);

  const valueLabel = type === "percent" ? "Percent off (5-80)" : type === "amount" ? "Rupees off each product" : "Sale price";
  const stepProblem = (): string | null => {
    if (step === 0) {
      if (!name.trim() || name.trim().length > 40) return "Give the sale a name buyers will see (up to 40 characters).";
      if (type === "bulk" && !(Number(bulkQty) >= 2 && Number(bulkPct) >= 1)) return "Bulk offers need a minimum quantity (2 or more) and a percent.";
    }
    if (step === 1) {
      if (effectiveScope === "categories" && !chosenCats.length) return "Choose at least one category.";
      if (effectiveScope === "products" && !chosen.length) return "Choose at least one product.";
      if (effectiveScope !== "products" && type !== "bulk" && !value) return `Enter the ${type === "percent" ? "percent" : "rupees"} off.`;
      if (effectiveScope === "products" && type !== "bulk" && chosen.some((c) => !c.value && !value)) return "Give every chosen product a value (or a value for all).";
    }
    return null;
  };

  function next() {
    const problem = stepProblem();
    if (problem) { setError(problem); return; }
    setError(null);
    if (step === 2) {
      start(async () => {
        const r = await previewSale(input);
        if (!r.ok) { setError(errorText(r.error)); return; }
        setPreview(r.data);
        setStep(3);
      });
      return;
    }
    setStep(step + 1);
  }

  function search() {
    start(async () => {
      const r = await findProducts(query);
      if (r.ok) setFound(r.data.products); else setError(errorText(r.error));
    });
  }

  function confirm() {
    start(async () => {
      const r = await saveSale(input);
      if (!r.ok) { setError(errorText(r.error)); return; }
      if (r.data.result !== "ok") { setPreview(r.data); setStep(3); setError("Nothing was saved. See the products below."); return; }
      router.push("/seller/dashboard/sales");
    });
  }

  const samples = (preview?.included || []).slice(0, 3);
  return (
    <div className="sale-wizard">
      <ol className="sale-steps" aria-label="Steps">
        {STEPS.map((label, i) => <li key={label} aria-current={i === step ? "step" : undefined} className={i < step ? "done" : undefined}>{i + 1}. {label}</li>)}
      </ol>
      <p className="muted">{HELP_TEXT} Your sales can last up to {limits.max_days} days.</p>

      {step === 0 ? (
        <section className="dashboard-card" aria-label={STEPS[0]}>
          <label>Sale name (buyers see it) <small className="muted">{name.length}/40</small>
            <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Winter sale" />
          </label>
          <fieldset className="banner-fieldset">
            <legend>Kind of sale</legend>
            {(Object.keys(TYPE_TEXT) as SaleType[]).map((t) => (
              <label key={t} className="inline"><input type="radio" name="type" checked={type === t} onChange={() => setType(t)} /> {TYPE_TEXT[t]}</label>
            ))}
          </fieldset>
          {type === "bulk" ? (
            <div className="banner-row">
              <label>Minimum quantity<input className="input" type="number" min={2} max={100} value={bulkQty} onChange={(e) => setBulkQty(e.target.value)} /></label>
              <label>Percent off from that quantity<input className="input" type="number" min={5} max={80} value={bulkPct} onChange={(e) => setBulkPct(e.target.value)} /></label>
            </div>
          ) : null}
        </section>
      ) : null}

      {step === 1 ? (
        <section className="dashboard-card" aria-label={STEPS[1]}>
          {type === "fixed_price" ? <p className="muted">Fixed sale prices are set for chosen products, each with its own price.</p> : (
            <fieldset className="banner-fieldset">
              <legend>What is on sale</legend>
              {(Object.keys(SCOPE_TEXT) as SaleScope[]).map((sc) => (
                <label key={sc} className="inline"><input type="radio" name="scope" checked={scope === sc} onChange={() => setScope(sc)} /> {SCOPE_TEXT[sc]}</label>
              ))}
            </fieldset>
          )}
          {type !== "bulk" && type !== "fixed_price" ? (
            <label>{valueLabel}{effectiveScope === "products" ? " (for every chosen product; each can have its own below)" : ""}
              <input className="input" type="number" min={1} value={value} onChange={(e) => setValue(e.target.value)} />
            </label>
          ) : null}
          {effectiveScope === "categories" ? (
            categories.length ? (
              <fieldset className="banner-fieldset">
                <legend>Categories</legend>
                {categories.map((c) => (
                  <label key={c} className="inline"><input type="checkbox" checked={chosenCats.includes(c)} onChange={(e) => setChosenCats(e.target.checked ? [...chosenCats, c] : chosenCats.filter((x) => x !== c))} /> {c}</label>
                ))}
              </fieldset>
            ) : <p className="muted">Your published products have no categories yet.</p>
          ) : null}
          {effectiveScope === "products" ? (
            <div className="banner-picker">
              <div className="banner-picker-search">
                <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }} placeholder="Search your products" aria-label="Search your products" />
                <button type="button" className="btn btn-outline btn-sm" onClick={search} disabled={busy}>Search</button>
              </div>
              {found ? (
                <ul className="banner-results">
                  {found.map((p) => {
                    const added = chosen.some((c) => c.product_id === p.id);
                    return (
                      <li key={p.id}>
                        <button type="button" className="btn btn-ghost btn-sm" disabled={added} aria-pressed={added}
                          onClick={() => setChosen([...chosen, { product_id: p.id, name: p.product_name, price: p.retail_price ? Number(String(p.retail_price).replace(/,/g, "")) : null, value: "" }])}>
                          {added ? "✓ " : "+ "}{p.product_name}{p.retail_price ? <small> · Rs {p.retail_price}</small> : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              {chosen.length ? (
                <table className="admin-table sale-chosen">
                  <thead><tr><th>Product</th><th>Price</th>{type !== "bulk" ? <th>{valueLabel}</th> : null}<th /></tr></thead>
                  <tbody>
                    {chosen.map((c) => (
                      <tr key={c.product_id}>
                        <td>{c.name}</td>
                        <td>{c.price !== null ? formatPrice(c.price) : "–"}</td>
                        {type !== "bulk" ? (
                          <td><input className="input" type="number" min={1} value={c.value} placeholder={value || ""} aria-label={`${valueLabel} for ${c.name}`}
                            onChange={(e) => setChosen(chosen.map((x) => (x.product_id === c.product_id ? { ...x, value: e.target.value } : x)))} /></td>
                        ) : null}
                        <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => setChosen(chosen.filter((x) => x.product_id !== c.product_id))}>Remove</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="muted">No products chosen yet.</p>}
            </div>
          ) : null}
        </section>
      ) : null}

      {step === 2 ? (
        <section className="dashboard-card" aria-label={STEPS[2]}>
          <div className="banner-row">
            <label>Starts (Pakistan time; empty = now)<input className="input" type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} /></label>
            <label>Ends (empty = the longest allowed, {limits.max_days} days)<input className="input" type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} /></label>
          </div>
          <p className="muted">A sale can start up to 30 days ahead and lasts at least an hour.</p>
        </section>
      ) : null}

      {step >= 3 && preview ? (
        <section className="dashboard-card" aria-label={STEPS[3]}>
          {preview.result === "preview" || preview.result === "ok" ? (
            <>
              <p><strong>{preview.included_count}</strong> {preview.included_count === 1 ? "product" : "products"} on sale{preview.starts_at && preview.ends_at ? `, ${new Date(preview.starts_at).toLocaleString("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })} – ${new Date(preview.ends_at).toLocaleString("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })}` : ""}.</p>
              <h3>How buyers will see it</h3>
              <ul className="sale-samples">
                {samples.map((p) => (
                  <li key={p.product_id}>
                    <SaleTag label={type === "bulk" ? `Buy ${bulkQty}+, save ${bulkPct}%` : `${p.percent_off}% off`} />
                    <span>{p.name}</span>
                    {type === "bulk" ? <strong>{formatPrice(p.price)} <small className="muted">({formatPrice(p.sale_price)} each from {bulkQty})</small></strong>
                      : <strong>{formatPrice(p.sale_price)} <s className="was-price">{formatPrice(p.price)}</s></strong>}
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="form-error">{preview.result === "refused" ? "These products can't be in this sale, so nothing would be saved:" : "No product can be in this sale:"}</p>}
          {preview.skipped?.length ? (
            <>
              <h3>{preview.result === "preview" ? "Skipped" : "Why"} ({preview.skipped.length})</h3>
              <ul className="sale-skipped">{preview.skipped.map((x) => <li key={x.product_id}>{x.name || "A product"}: {REASON_TEXT[x.reason] || x.reason}</li>)}</ul>
            </>
          ) : null}
        </section>
      ) : null}

      {step === 4 ? (
        <section className="dashboard-card" aria-label={STEPS[4]}>
          <p>Ready to {mode === "edit" ? "save the changes to" : "start"} <strong>{name}</strong>. You can end it early at any time; you can&rsquo;t raise a product&rsquo;s price while it runs.</p>
        </section>
      ) : null}

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="banner-actions">
        {step > 0 ? <button type="button" className="btn btn-ghost" onClick={() => { setError(null); setStep(step === 4 ? 3 : step === 3 ? 2 : step - 1); }} disabled={busy}>Back</button> : null}
        {step < 3 ? <button type="button" className="btn btn-primary" onClick={next} disabled={busy}>{step === 2 ? (busy ? "Checking…" : "Preview") : "Next"}</button> : null}
        {step === 3 && (preview?.result === "preview") ? <button type="button" className="btn btn-primary" onClick={() => setStep(4)}>Looks right</button> : null}
        {step === 4 ? <button type="button" className="btn btn-primary" onClick={confirm} disabled={busy}>{busy ? "Saving…" : mode === "edit" ? "Save changes" : "Start sale"}</button> : null}
      </div>
    </div>
  );
}
