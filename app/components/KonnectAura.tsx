// Munshi Konnect's background "aura": many faint lines radiating
// from the centre M to empty dotted endpoints across the whole hero, a mesh of short links between
// neighbouring endpoints, and a line to each floating product chip. No names, logos or text.
// It is drawn in the hub's own units (the hub is 520 units wide), centred on the hub, so it lines
// up with the real stores at any screen size. Positions come from a fixed seed, so the server
// always draws the same picture. One inline SVG, at most 150 elements. Decorative (aria-hidden);
// CSS/SVG motion only, off under prefers-reduced-motion.

const W = 2400; // drawing width, in hub units
const H = 1400; // drawing height
const SPOKES = 36;
const MESH = 18;
const TRAFFIC = 10;

/** A small deterministic random generator (mulberry32). */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tiers: "a" is drawn everywhere (12), "b" from tablet up (20 in all), "c" on desktop only (36).
const tier = (i: number) => (i < 12 ? "a" : i < 20 ? "b" : "c");
const worst = (x: string, y: string) => (x > y ? x : y);

type End = { x: number; y: number; len: number; gold: boolean; dashed: boolean; t: string; i: number };

function build(): { ends: End[]; mesh: [End, End][] } {
  const rand = seeded(20261126);
  const ends: End[] = Array.from({ length: SPOKES }, (_, i) => {
    // Even spread with jitter, so no side is empty; lengths from just past the store rings to the edges.
    const angle = (i / SPOKES) * Math.PI * 2 + (rand() - 0.5) * 0.32;
    const reach = i % 3 === 0 ? 0.92 + rand() * 0.18 : 0.38 + rand() * 0.5;
    const rx = (W / 2) * reach;
    const ry = (H / 2) * reach;
    const x = Math.cos(angle) * rx;
    const y = Math.sin(angle) * ry;
    return { x, y, len: Math.hypot(x, y), gold: rand() < 0.4, dashed: rand() < 0.45, t: "", i };
  });
  // Order by length, so the shortest (nearest the hub) are the ones every screen keeps.
  ends.sort((p, q) => p.len - q.len).forEach((e, i) => { e.t = tier(i); e.i = i; });
  const mesh: [End, End][] = [];
  const seen = new Set<string>();
  for (const e of ends) {
    if (mesh.length >= MESH) break;
    const near = ends.filter((o) => o !== e).sort((p, q) => Math.hypot(p.x - e.x, p.y - e.y) - Math.hypot(q.x - e.x, q.y - e.y))[0];
    const key = [e.i, near.i].sort().join("-");
    if (seen.has(key) || Math.hypot(near.x - e.x, near.y - e.y) > 420) continue;
    seen.add(key);
    mesh.push([e, near]);
  }
  return { ends, mesh };
}

const NET = build();
const MAX = Math.max(...NET.ends.map((e) => e.len));
// Brighter near the hub, fading outwards.
const fade = (len: number) => (0.35 - 0.2 * (len / MAX)).toFixed(3);

// Where the line to each product chip ends: the chip's inner edge, in hub units from the centre.
// Matches .product-N in globals.css (with and without the second ring).
const CHIP_ENDS = {
  one: [[-190, -222], [195, 195], [-165, 228], [185, -212]],
  two: [[-228, -262], [228, 272], [-228, 272], [228, -262]],
} as const;

export default function KonnectAura({ products = 0, ringTwo = false }: { products?: number; ringTwo?: boolean }) {
  const { ends, mesh } = NET;
  const traffic = ends.filter((_, i) => i % Math.floor(SPOKES / TRAFFIC) === 0).slice(0, TRAFFIC);
  return (
    <div className="konnect-aura" aria-hidden="true">
      <svg viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`} focusable="false">
        <g className="aura-drift">
          {ends.map((e) => (
            <line key={`s${e.i}`} x1={0} y1={0} x2={e.x} y2={e.y} className={`aura-line t-${e.t}${e.gold ? " gold" : ""}${e.dashed ? " dashed" : ""}`} strokeOpacity={fade(e.len)} />
          ))}
          {mesh.map(([p, q]) => (
            <line key={`m${p.i}-${q.i}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={`aura-mesh t-${worst(p.t, q.t)}`} />
          ))}
          {ends.map((e) => (
            <circle key={`r${e.i}`} cx={e.x} cy={e.y} r={7} className={`aura-ring t-${e.t}`} style={{ animationDelay: `-${((e.i * 0.7) % 6).toFixed(1)}s` }} />
          ))}
          {ends.map((e) => (
            <circle key={`d${e.i}`} cx={e.x} cy={e.y} r={2.6} className={`aura-dot t-${e.t}${e.gold ? " gold" : ""}`} />
          ))}
          {traffic.map((e, n) => (
            <circle key={`t${e.i}`} r={3} className={`aura-traffic t-${e.t}`}
              style={{ "--x": `${e.x}px`, "--y": `${e.y}px`, animationDuration: `${5 + (n % 4) * 1.6}s`, animationDelay: `-${n * 0.9}s` } as React.CSSProperties} />
          ))}
        </g>
        {CHIP_ENDS[ringTwo ? "two" : "one"].slice(0, products).map(([x, y], i) => (
          <line key={`p${i}`} x1={0} y1={0} x2={x} y2={y} className="aura-product" />
        ))}
      </svg>
    </div>
  );
}
