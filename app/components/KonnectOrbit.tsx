// Munshi Konnect's network graphic, built from real data
// only: Munshi Mart plus every store on Konnect (enabled and agreed), each with its name, its domain
// and an initials avatar on a gold disc. Up to 10 nodes sit on one ring beside the hero text; with
// 11-20 the stores are split evenly between an inner and an outer ring (never one alone on a ring)
// in a wide band below the text; above 20 a "+N more stores" chip. Phones get one compact ring of up
// to 8 nodes and a "+N" chip. The gold M coin is at the centre. Real products float in the corners;
// a click runs a Konnect search for that product.
// The ring sizes (lib/konnect-layout.ts) were checked for every store count (1-20) so that no store
// pill overlaps another, the centre coin or a product chip, and everything stays inside the hub.
// Decorative (aria-hidden): the stores are also listed as text on the page. CSS/SVG motion only,
// all of it off under prefers-reduced-motion.
import Image from "next/image";
import Link from "next/link";
import MunshiLogo from "./MunshiLogo";
import KonnectAura from "./KonnectAura";
import { SITE_URL } from "../../lib/brand";
import type { KonnectSample, KonnectStore } from "../../lib/hero-data";
import { LAYOUTS, arrange, arrangeCompact, type Placed } from "../../lib/konnect-layout";

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

const USE_COIN = process.env.MUNSHI_M_COIN === "1";

type Store = { key: string; name: string; host: string; mark: string; home?: boolean };
type Node = Placed<Store>;
const rupees = (n: number) => `Rs ${Math.round(n).toLocaleString("en-PK")}`;
const left = (x: number) => `${(50 + x * 100).toFixed(3)}%`;
const top = (y: number, h: number) => `${(50 + (y / h) * 100).toFixed(3)}%`;

function Chips({ nodes, h, className }: { nodes: Node[]; h: number; className: string }) {
  return (
    <div className={`orbit-nodes ${className}`}>
      {nodes.map((n, order) => (
        <div key={n.key} className="orbit-node" style={{ left: left(n.x), top: top(n.y, h), animationDelay: `${order * 80}ms` }}>
          <span className={`orbit-chip${n.home ? " home" : ""}`}>
            <span className="orbit-badge">{n.mark}</span>
            <span className="orbit-chip-text">
              <strong>{n.name}</strong>
              <small>{n.host}</small>
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

function Links({ nodes, h, rings, className }: { nodes: Node[]; h: number; rings: readonly { rx: number; ry: number }[]; className: string }) {
  // viewBox: 1000 units across the hub's width, centred.
  const H = h * 1000;
  return (
    <svg className={`orbit-svg ${className}`} viewBox={`-500 ${-H / 2} 1000 ${H}`} focusable="false">
      <g className="orbit-decor">
        <ellipse rx={470} ry={H / 2 - 14} className="decor-line" />
      </g>
      {rings.map((r, i) => <ellipse key={i} rx={r.rx * 1000} ry={r.ry * 1000} className={`orbit-ring${i ? " ring-2" : ""}`} />)}
      {nodes.map((n) => (
        <g key={n.key}>
          <line x1={0} y1={0} x2={n.x * 1000} y2={n.y * 1000} className="orbit-link" />
          <circle r={3.2} className="orbit-traffic" style={{ "--x": `${n.x * 1000}px`, "--y": `${n.y * 1000}px`, animationDelay: `${(n.i % 6) * 0.55 + (n.ring - 1) * 0.3}s` } as React.CSSProperties} />
        </g>
      ))}
    </svg>
  );
}

export default function KonnectOrbit({ stores, samples = [] }: { stores: KonnectStore[]; samples?: KonnectSample[] }) {
  const mart: Store = { key: "mart", name: "Munshi Mart", host: new URL(SITE_URL).hostname.replace(/^www\./, ""), mark: "M", home: true };
  const all: Store[] = [mart, ...stores.map((s) => ({ key: s.slug, name: s.name, host: s.host, mark: initials(s.name) }))];
  const { mode, nodes, more } = arrange(all);
  const layout = LAYOUTS[mode];
  const { nodes: compact, more: compactMore } = arrangeCompact(all);
  // Glow grows gently with the network (1 store: 0.45, 20+: 1).
  const strength = Math.min(1, 0.4 + all.length * 0.03);
  return (
    <div className={`konnect-orbit orbit-${mode}`} aria-hidden="true" style={{ "--strength": strength, "--hub-h": layout.h, "--compact-h": LAYOUTS.compact.h } as React.CSSProperties}>
      <KonnectAura ringTwo={mode === "wide"} />
      <div className="orbit-stage">
        <div className="orbit-glow" />
        <Links nodes={nodes} h={layout.h} rings={layout.rings} className="full-only" />
        <Links nodes={compact} h={LAYOUTS.compact.h} rings={LAYOUTS.compact.rings} className="compact-only" />
        <div className="orbit-centre">
          <span className="orbit-pulse" />
          {USE_COIN ? (
            <Image src="/brand/m-coin.webp" alt="" width={560} height={560} sizes="140px" preload className="orbit-coin" />
          ) : (
            <MunshiLogo size={120} className="orbit-coin orbit-coin-drawn" />
          )}
        </div>
        <Chips nodes={nodes} h={layout.h} className="full-only" />
        <Chips nodes={compact} h={LAYOUTS.compact.h} className="compact-only" />
        {samples.slice(0, 4).map((p, i) => (
          <Link key={p.name} href={`/konnect?q=${encodeURIComponent(p.name)}`} className={`orbit-product full-only product-${i}`} tabIndex={-1}>
            <span className="product-glyph">⌕</span>
            <span className="orbit-chip-text">
              <strong>{p.name}</strong>
              <small>{rupees(p.price)}</small>
            </span>
          </Link>
        ))}
      </div>
      {more ? <span className="orbit-more full-only">+{more} more stores</span> : null}
      {compactMore ? <span className="orbit-more compact-only">+{compactMore} more stores</span> : null}
    </div>
  );
}
