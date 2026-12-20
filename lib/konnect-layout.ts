// Ring layout for the Konnect hub. Pure maths, so a test can
// check that no store pill overlaps another, the centre coin or a product chip, and that all stay
// inside the hub, for every store count from 1 to 20.
//
// Units are fractions of the hub's width. The CSS sizes the pills to match (globals.css, KONNECT
// RESTYLE): a pill is at most PILL.w wide and PILL.h tall in "single" units; "wide" and "compact"
// scale them by their own factor (--u).

export const ONE_RING = 10; // up to this many nodes on a single ring
export const SHOWN = 20; // nodes drawn on desktop; the rest are "+N more stores"
export const COMPACT = 8; // nodes on a phone

export const LAYOUTS = {
  // Up to 10 nodes beside the hero text.
  single: { h: 0.86, u: 1, coin: 0.115, chips: true, rings: [{ rx: 0.375, ry: 0.23 }] },
  // 11-20 nodes in a wide band below the text: inner and outer rings.
  wide: { h: 0.56, u: 0.581, coin: 0.07, chips: true, rings: [{ rx: 0.235, ry: 0.16 }, { rx: 0.395, ry: 0.24 }] },
  // Phones: one ring of up to 8, no product chips.
  compact: { h: 0.56, u: 1.19, coin: 0.12, chips: false, rings: [{ rx: 0.355, ry: 0.2 }] },
} as const;

/** Largest pill and product chip, in "single" units (times --u in the CSS). */
export const PILL = { w: 0.21, h: 0.062 } as const;
export const CHIP = { w: 0.25, h: 0.075 } as const;

export type LayoutName = keyof typeof LAYOUTS;
export type Placed<T> = T & { x: number; y: number; ring: 1 | 2; i: number };

/** Even spacing from the top; an even count is turned half a step, so no pill sits alone at the top. */
export const startAngle = (n: number) => -Math.PI / 2 + (n % 2 === 0 && n >= 4 ? Math.PI / n : 0);

export function ring<T>(list: T[], rx: number, ry: number, ringNo: 1 | 2, start: number): Placed<T>[] {
  return list.map((s, i) => {
    const a = start + (i / list.length) * Math.PI * 2;
    return { ...s, x: Math.cos(a) * rx, y: Math.sin(a) * ry, ring: ringNo, i };
  });
}

/** One ring up to 10 nodes; above that, the shown nodes are split evenly between two rings. */
export function arrange<T>(all: T[]): { mode: "single" | "wide"; nodes: Placed<T>[]; more: number } {
  const shown = all.slice(0, SHOWN);
  const more = all.length - shown.length;
  if (shown.length <= ONE_RING) {
    const [r] = LAYOUTS.single.rings;
    return { mode: "single", nodes: ring(shown, r.rx, r.ry, 1, startAngle(shown.length)), more };
  }
  const innerCount = Math.ceil(shown.length / 2);
  const outerCount = shown.length - innerCount;
  const [r1, r2] = LAYOUTS.wide.rings;
  const s1 = startAngle(innerCount);
  // The outer ring is turned half its own step, so its stores sit between the inner ones.
  return {
    mode: "wide",
    nodes: [...ring(shown.slice(0, innerCount), r1.rx, r1.ry, 1, s1), ...ring(shown.slice(innerCount), r2.rx, r2.ry, 2, s1 + Math.PI / outerCount)],
    more,
  };
}

/** The compact (phone) ring: the first 8 nodes. */
export function arrangeCompact<T>(all: T[]): { nodes: Placed<T>[]; more: number } {
  const list = all.slice(0, COMPACT);
  const [r] = LAYOUTS.compact.rings;
  return { nodes: ring(list, r.rx, r.ry, 1, startAngle(list.length)), more: all.length - list.length };
}
