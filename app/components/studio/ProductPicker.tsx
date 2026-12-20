"use client";
// Choosing one of the store's products. mode "place": where a picture goes (first, or in place of one
// of its pictures). mode "pictures": which listed pictures to run through Studio.
import { useEffect, useState } from "react";
import { studioProducts } from "../../seller/dashboard/studio-actions";
import { STUDIO_ERRORS } from "../../../lib/studio/model";
import { errorText } from "../../../lib/accounts/text";

type Item = { id: string; product_name: string; image_urls: string[] | null; status: string };
const message = (code: string) => STUDIO_ERRORS[code] || errorText(code);

export default function ProductPicker({ mode, onPlace, onPictures, onClose, initialProducts }: {
  mode: "place" | "pictures";
  onPlace?: (productId: string, place: "first" | number, name: string) => void;
  onPictures?: (pictures: { product_id: string; index: number; preview: string; name: string }[]) => void;
  onClose: () => void;
  initialProducts?: Item[];
}) {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Item[] | null>(initialProducts || null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Item | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());

  async function load(text: string) {
    setError(null);
    const result = await studioProducts(text, 1);
    if (result.ok) setProducts(result.data.products); else setError(result.error);
  }
  useEffect(() => {
    if (initialProducts) return;
    let live = true;
    studioProducts("", 1).then((result) => { if (!live) return; if (result.ok) setProducts(result.data.products); else setError(result.error); });
    return () => { live = false; };
  }, [initialProducts]);

  const key = (id: string, index: number) => `${id}:${index}`;
  const toggle = (id: string, index: number) => setChosen((s) => { const next = new Set(s); if (next.has(key(id, index))) next.delete(key(id, index)); else next.add(key(id, index)); return next; });
  const add = () => {
    const list = (products || []).flatMap((p) => (p.image_urls || []).map((url, index) => ({ product_id: p.id, index, preview: url, name: p.product_name })))
      .filter((p) => chosen.has(key(p.product_id, p.index)));
    onPictures?.(list);
  };

  return (
    <div className="studio-picker" role="group" aria-label={mode === "place" ? "Choose a product" : "Choose product pictures"}>
      <div className="studio-picker-head">
        <form onSubmit={(e) => { e.preventDefault(); void load(query); }} className="studio-inline-form">
          <input className="input" type="search" placeholder="Search your products" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search your products" />
          <button className="btn btn-outline btn-sm" type="submit">Search</button>
        </form>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
      </div>
      {error ? <p className="form-error" role="alert">{message(error)}</p> : null}
      {!products ? <p className="muted" role="status">Loading your products…</p> : null}
      {products && !products.length ? <p className="muted">No products found.</p> : null}
      {mode === "place" && open ? (
        <div className="studio-place">
          <p><strong>{open.product_name}</strong>: where should the picture go?</p>
          <div className="studio-place-options">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onPlace?.(open.id, "first", open.product_name)} disabled={(open.image_urls || []).length >= 10}>Add as the first picture</button>
            {(open.image_urls || []).map((url, i) => (
              <button type="button" key={url} className="studio-place-thumb" onClick={() => onPlace?.(open.id, i, open.product_name)} aria-label={`Replace picture ${i + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" loading="lazy" />
                <span>Replace {i + 1}</span>
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(null)}>Choose another product</button>
        </div>
      ) : (
        <ul className="studio-picker-list">
          {(products || []).map((p) => (
            <li key={p.id}>
              {mode === "place" ? (
                <button type="button" className="studio-picker-row" onClick={() => setOpen(p)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image_urls?.[0] ? <img src={p.image_urls[0]} alt="" loading="lazy" /> : <span className="thumb-empty" />}
                  <span>{p.product_name}<small className="muted"> · {(p.image_urls || []).length} picture{(p.image_urls || []).length === 1 ? "" : "s"}</small></span>
                </button>
              ) : (
                <div className="studio-picker-pictures">
                  <span>{p.product_name}</span>
                  <div>
                    {(p.image_urls || []).length ? (p.image_urls || []).map((url, i) => (
                      <label key={url} className={chosen.has(key(p.id, i)) ? "studio-check selected" : "studio-check"}>
                        <input type="checkbox" checked={chosen.has(key(p.id, i))} onChange={() => toggle(p.id, i)} />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt={`${p.product_name}, picture ${i + 1}`} loading="lazy" />
                      </label>
                    )) : <small className="muted">No pictures</small>}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {mode === "pictures" ? <button type="button" className="btn btn-primary btn-sm" disabled={!chosen.size} onClick={add}>Add {chosen.size || ""} picture{chosen.size === 1 ? "" : "s"}</button> : null}
    </div>
  );
}
