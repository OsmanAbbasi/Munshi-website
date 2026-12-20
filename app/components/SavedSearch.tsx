// A WhatsApp search's full list on Munshi Konnect. The ones shown on WhatsApp come
// first with the same labels (M1, E1, ...), then the rest. Store products open through the counted short
// link (/g/<code>-k); Munshi Mart products open their page. Searching again on the page works as usual.
import Link from "next/link";
import ThumbImg from "./ThumbImg";
import FeaturedTag from "./FeaturedTag";

export type Saved = {
  status: "ok"; query: string; total: number;
  munshi: { id: string; label: string | null; title: string; price: string | null; store_name: string | null; image: string | null; featured: boolean }[];
  external: { label: string | null; title: string; store: string | null; price: string | null; read: string | null; code: string | null; featured: boolean }[];
};

const day = (iso: string | null) => {
  const at = Date.parse(iso || "");
  return Number.isFinite(at) ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short" }).format(new Date(at)) : null;
};

export default function SavedSearch({ saved }: { saved: Saved }) {
  return (
    <div className="konnect-results saved-search">
      <p className="notice" role="status">
        All {saved.total} results for your WhatsApp search &ldquo;{saved.query}&rdquo;. Labels match your WhatsApp message (for example &ldquo;order M1&rdquo; there).
      </p>
      <section>
        <h2>Munshi Mart</h2>
        {saved.munshi.length ? (
          <ul className="konnect-list">
            {saved.munshi.map((p) => (
              <li key={p.id}>
                {p.image ? (
                  <ThumbImg className="konnect-thumb" src={p.image} />
                ) : <span className="konnect-thumb store-tile" style={{ background: "#12261F", color: "#E9A23B" }}>M</span>}
                <div>
                  <Link href={`/products/${p.id}`}><strong>{p.label ? <span className="result-label">{p.label}</span> : null}{p.title}</strong></Link>
                  <span className="muted">{p.price ? `Rs ${p.price}` : ""}{p.store_name ? ` · ${p.store_name}` : ""}</span> <FeaturedTag on={p.featured} />
                </div>
                <Link className="btn btn-primary btn-sm" href={`/products/${p.id}`}>View</Link>
              </li>
            ))}
          </ul>
        ) : <p className="muted">No Munshi Mart matches.</p>}
      </section>
      <section>
        <h2>Partner stores</h2>
        {saved.external.length ? (
          <ul className="konnect-list">
            {saved.external.map((p, i) => (
              <li key={`${p.code || "x"}-${i}`}>
                <span className="konnect-thumb store-tile">{(p.store || "?").slice(0, 2).toUpperCase()}</span>
                <div>
                  <strong>{p.label ? <span className="result-label">{p.label}</span> : null}{p.title}</strong>
                  <span className="muted">{p.store || ""}{p.price ? ` · ${p.price}${day(p.read) ? ` (as of ${day(p.read)})` : ""}` : ""}</span> <FeaturedTag on={p.featured} />
                </div>
                {p.code ? <a className="btn btn-outline btn-sm" href={`/g/${p.code}-k`} rel="nofollow noopener" target="_blank">Visit store</a> : null}
              </li>
            ))}
          </ul>
        ) : <p className="muted">No partner store matches.</p>}
        <p className="muted">Prices of partner stores are as last read; check price, stock and delivery on the store&rsquo;s page.</p>
      </section>
    </div>
  );
}
