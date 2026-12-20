// The homepage banner row, below the Konnect search and the category chips, above "Just listed".
// Desktop: the main slot about two-thirds wide, the two side slots stacked beside it. No side slides: the main slot
// goes full width; one side slot: it takes the full side height; nothing live: the row is not drawn at all.
// Phones: the main slot full width (swipe), the side slots side by side below it.
import { homeLayout, type PromoSlots } from "../../../lib/promo-model";
import PromoCarousel from "./PromoCarousel";

export default function PromoSection({ slots }: { slots: PromoSlots }) {
  const layout = homeLayout(slots);
  if (!layout.show) return null;
  const grid = ["promo-grid", layout.mainOnly ? "main-only" : "", layout.sideOnly ? "side-only" : "", layout.side.length === 1 ? "one-side" : ""].filter(Boolean).join(" ");
  return (
    <section className="container promo-row" aria-label="Offers and announcements">
      <div className={grid}>
        {layout.main.length ? (
          <PromoCarousel className="promo-main" slides={layout.main} label="Featured offers" ratio="2 / 1" phoneRatio={layout.mobileSquare ? "1 / 1" : "2 / 1"} loadFirst />
        ) : null}
        {layout.side.length ? (
          <div className="promo-side">
            {layout.side.map((list, i) => (
              <PromoCarousel key={list[0].slot} className="promo-side-slot" slides={list} label={i === 0 ? "More offers" : "Also on Munshi"} ratio="80 / 38" />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
