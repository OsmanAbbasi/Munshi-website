import ThumbImg from "../components/ThumbImg";
import Link from "next/link";
import { partnerLogo } from "../../lib/konnect-logo";
import FeaturedTag from "../components/FeaturedTag";
import SavedSearch, { type Saved } from "../components/SavedSearch";
import type { Metadata } from "next";
import KonnectOrbit from "../components/KonnectOrbit";
import HeroBackdrop from "../components/HeroBackdrop";
import { konnectHub } from "../../lib/hero-data";
import { callAccounts } from "../../lib/accounts/service";
import { requestIp } from "../../lib/traffic";
import { KONNECT_TEXT as T, NAMES, POWERED_BY } from "../../lib/site-text";
import { pageMeta } from "../../lib/seo";

// Saved "View all" lists (?v=) and searches share the page's canonical address.
export const metadata: Metadata = pageMeta({
  path: "/konnect",
  title: `${NAMES.konnect.name}: ${NAMES.konnect.description}`,
  description: T.intro,
});
export const dynamic = "force-dynamic";

type Result = {
  query: string;
  mart: { id: string; name: string; price: string | null; store_name: string | null; image_url: string | null; featured?: boolean }[] | null;
  // Featured stores come first (the service orders them) with a small tag.
  partners: { store: string; store_name: string; logo_url?: string | null; status: string; featured?: boolean; products: { title: string; price_text: string | null; synced_at: string | null; token: string; image_url: string | null }[] }[];
  live_skipped: boolean;
  stores_checked: number;
};

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const synced = (value: string | null) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" })
    : "";
};

// Munshi Mart and partner stores together, with the bot's
// search engine (in the catalogue service). Partner links are counted /go/ links. A partner's
// product photo appears only when that store allows it (show_images_on_konnect).
export default async function KonnectPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; gone?: string; v?: string }> }) {
  const params = await searchParams;
  // "View all on Munshi Konnect" from WhatsApp (/k/<code> -> ?v=<code>): that search's saved list,
  // or a fresh search for the same words once it has expired.
  const v = typeof params.v === "string" && /^[A-Za-z0-9]{7}$/.test(params.v) ? params.v : null;
  const snapshot = v ? await callAccounts<Saved | { status: "expired"; query: string } | { status: "missing" }>("konnect/snapshot", { code: v }) : null;
  const saved = snapshot?.ok && snapshot.data.status === "ok" ? (snapshot.data as Saved) : null;
  const expiredQuery = snapshot?.ok && snapshot.data.status === "expired" ? snapshot.data.query : "";
  const q = (saved ? saved.query : (Array.isArray(params.q) ? params.q[0] : params.q || "") || expiredQuery).trim().slice(0, 200);
  const [result, storeList] = await Promise.all([
    !saved && q.length >= 2 ? requestIp().then((ip) => callAccounts<Result>("konnect/search", { query: q, ip })) : Promise.resolve(null),
    konnectHub(),
  ]);
  // Local demo mode only (MUNSHI_CATALOG_FIXTURES=1, never on the live site): sample stores and products for
  // the graphic, MUNSHI_DEMO_STORES of them (default 4), to check the rings and the "+N more" chip.
  const fixture = process.env.MUNSHI_CATALOG_FIXTURES === "1";
  const demo = fixture
    ? Array.from({ length: Math.min(40, Number(process.env.MUNSHI_DEMO_STORES) || 4) }, (_, n) => ({ slug: `demo-${n + 1}`, name: `Demo Store ${n + 1}`, host: `demo-${n + 1}.example` }))
    : [];
  const demoSamples = fixture ? [{ name: "Demo product A", price: 6300, store: "Demo" }, { name: "Demo product B", price: 2200, store: "Demo" }, { name: "Demo product C", price: 7300, store: "Demo" }] : [];
  // The graphic and the "stores connected" line use the same cached list (refreshed every 5 minutes).
  const stores = fixture ? demo : storeList?.stores || [];
  const samples = fixture ? demoSamples : storeList?.samples || [];
  const errorText = result && !result.ok ? (result.error === "rate_limited" ? T.tooMany : T.error) : null;
  const data = result?.ok ? result.data : null;
  const unavailable = data?.partners.filter((g) => g.status === "unavailable").map((g) => g.store_name) || [];
  return (
    <>
      <section className="konnect-hero">
        <HeroBackdrop />
        <div className="container konnect-hero-grid">
          <div className="konnect-hero-copy">
            <p className="powered-by">{POWERED_BY}</p>
            <h1>
              {NAMES.konnect.name} <small className="name-description">{NAMES.konnect.description}</small>
            </h1>
            <p>{T.intro}</p>
            <form className="konnect-search" role="search" action="/konnect">
              <input className="input" type="search" name="q" defaultValue={q} placeholder={T.placeholder} aria-label={T.placeholder} maxLength={200} />
              <button className="btn btn-yellow">{T.search}</button>
            </form>
            {stores.length ? (
              <p className="konnect-connected">
                <span className="live-dot" aria-hidden="true" />
                <span>
                  <span className="count-up" style={{ "--to": stores.length + 1, "--digits": String(stores.length + 1).length } as React.CSSProperties} aria-hidden="true" />
                  <span className="visually-hidden">{stores.length + 1}</span> stores connected: Munshi Mart, {stores.map((s) => s.name).join(", ")}
                </span>
              </p>
            ) : null}
          </div>
          <KonnectOrbit stores={stores} samples={samples} />
        </div>
      </section>
      {q ? (
      <section className="container section konnect-page">
        {q && q.length < 2 ? <p className="muted">{T.tooShort}</p> : null}
        {/* A short link to a product that is no longer listed lands here with a search for it. */}
        {params.gone === "1" ? <p className="notice" role="status">That product is no longer listed. Here are similar products.</p> : null}
        {errorText ? <p className="form-error" role="alert">{errorText}</p> : null}
        {saved ? <SavedSearch saved={saved} /> : null}
        {data ? (
          <div className="konnect-results">
            <section>
              <h2>{T.mart}</h2>
              <p className="muted">{T.martNote}</p>
              {!data.mart?.length ? <p className="muted">{T.noMart}</p> : (
                <ul className="konnect-list">
                  {data.mart.map((p) => (
                    <li key={p.id}>
                      {p.image_url ? (
                        <ThumbImg className="konnect-thumb" src={p.image_url} />
                      ) : <span className="konnect-thumb store-tile" style={{ background: "#12261F", color: "#E9A23B" }}>M</span>}
                      <div>
                        <Link href={`/products/${p.id}`}><strong>{p.name}</strong></Link>
                        <span className="muted">{p.price ? `Rs ${p.price}` : ""}{p.store_name ? ` · ${p.store_name}` : ""}</span> <FeaturedTag on={p.featured} />
                      </div>
                      <Link className="btn btn-primary btn-sm" href={`/products/${p.id}`}>View</Link>
                    </li>
                  ))}
                </ul>
              )}
              <p><Link className="text-link" href={`/products?search=${encodeURIComponent(data.query)}`}>{T.moreMart} →</Link></p>
            </section>
            <section>
              <h2>{T.partners}</h2>
              <p className="muted">{T.partnersNote}</p>
              {data.stores_checked === 0 ? <p className="muted">{T.noPartnerStores}</p> : null}
              {data.partners.filter((g) => g.products.length).map((group) => (
                <div key={group.store} className="konnect-store">
                  <h3>{partnerLogo(group.logo_url) ? (
                    // eslint-disable-next-line @next/next/no-img-element -- the partner's 512 x 512 WebP logo, set by an admin
                    <img className="partner-logo" src={partnerLogo(group.logo_url)!} alt={`${group.store_name} logo`} width={28} height={28} loading="lazy" />
                  ) : <span className="orbit-badge small">{initials(group.store_name)}</span>} {group.store_name} <FeaturedTag on={group.featured} /></h3>
                  <ul className="konnect-list">
                    {group.products.map((p) => (
                      <li key={p.token}>
                        {p.image_url ? (
                          <ThumbImg className="konnect-thumb" src={p.image_url} />
                        ) : <span className="konnect-thumb store-tile">{initials(group.store_name)}</span>}
                        <div>
                          <strong>{p.title}</strong>
                          {p.synced_at ? <span className="muted">{T.priceAsOf(p.price_text, synced(p.synced_at))}</span> : null}
                        </div>
                        <a className="btn btn-outline btn-sm" href={`/go/${p.token}`} rel="nofollow noopener" target="_blank">{T.visit}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {data.stores_checked > 0 && !data.partners.some((g) => g.products.length) ? <p className="muted">{T.noPartners}</p> : null}
              {unavailable.length ? <p className="muted">{T.unavailable(unavailable.join(", "))}</p> : null}
              {data.live_skipped ? <p className="muted">{T.liveSkipped}</p> : null}
            </section>
          </div>
        ) : null}
      </section>
      ) : null}
      <section className="konnect-how" aria-labelledby="konnect-how-title">
        <HeroBackdrop />
        <div className="container konnect-how-inner">
          <h2 id="konnect-how-title" className="glass-panel about-label">{T.howTitle}</h2>
          <ol className="about-grid three about-steps">
            {T.how.map((step, i) => (
              <li key={step.title} className="glass-panel">
                <span className="about-step-number" aria-hidden="true">{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="glass-panel konnect-cta">
            <h2>{T.ctaTitle}</h2>
            <Link className="btn btn-yellow" href="/connect">{T.ctaButton}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
