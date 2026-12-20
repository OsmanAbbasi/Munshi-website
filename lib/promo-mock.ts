// Labelled example banners for local screenshots only (development, `?promo_mock=` on the homepage).
// Every slide says MOCK; pictures are drawn SVGs, not uploads. Never used on the live site (lib/promo.ts checks).
import { emptySlots, type PromoSlide, type PromoSlots, type SlotKey } from "./promo-model";

const picture = (label: string, width: number, height: number, ground: string, ink: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${ground}"/>` +
      `<circle cx="${width * 0.78}" cy="${height * 0.5}" r="${height * 0.34}" fill="none" stroke="${ink}" stroke-opacity="0.35" stroke-width="${height * 0.02}"/>` +
      `<text x="${width * 0.08}" y="${height * 0.46}" font-family="Segoe UI, Arial" font-weight="700" font-size="${height * 0.11}" fill="${ink}">MOCK PICTURE</text>` +
      `<text x="${width * 0.08}" y="${height * 0.6}" font-family="Segoe UI, Arial" font-size="${height * 0.06}" fill="${ink}" fill-opacity="0.8">${label} · ${width}×${height}</text></svg>`,
  )}`;

let n = 0;
const slide = (slot: SlotKey, values: Partial<PromoSlide>): PromoSlide => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  slot,
  intervalMs: 6000,
  mode: "designed",
  eyebrow: "MOCK DATA",
  headline: null,
  subtitle: null,
  cta: null,
  bg: "green",
  bgImage: null,
  textSide: "left",
  imageDesktop: null,
  imageMobile: null,
  alt: "",
  href: "/products",
  outbound: false,
  sponsored: false,
  ...values,
});

export function mockPromoSlots(scenario: string): PromoSlots {
  n = 0;
  const slots = emptySlots();
  if (scenario === "0") return slots;
  slots.home_main = [
    slide("home_main", { headline: "Winter deals on chargers", subtitle: "Mock slide: fast chargers and power banks from local stores", cta: "Shop now", alt: "Winter deals on chargers (mock)" }),
    slide("home_main", { mode: "image", eyebrow: null, imageDesktop: picture("Main banner", 1600, 800, "#0a2d23", "#f2d34f"), imageMobile: picture("Phone banner", 1080, 1080, "#0a2d23", "#f2d34f"), alt: "Mock picture banner" }),
    slide("home_main", { bg: "cream", textSide: "right", headline: "New stores this week", subtitle: "Mock slide on the cream background", cta: "Meet them", alt: "New stores this week (mock)", sponsored: true }),
  ];
  if (scenario === "1") return slots;
  slots.home_side_top = [
    slide("home_side_top", { bg: "dark_gold", headline: "RC parts", subtitle: "Mock side slide", cta: "Browse", alt: "RC parts (mock)" }),
  ];
  if (scenario === "2") return slots;
  slots.home_side_bottom = [
    slide("home_side_bottom", { bg: "deep_green", headline: "Sell on Munshi", subtitle: "Mock side slide", alt: "Sell on Munshi (mock)", href: "/seller" }),
    slide("home_side_bottom", { mode: "image", eyebrow: null, imageDesktop: picture("Side banner", 800, 380, "#205540", "#fffef9"), alt: "Mock side picture" }),
  ];
  return slots;
}
