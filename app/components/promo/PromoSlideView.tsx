// One banner slide's look, shared by the homepage carousel and the admin's live preview.
// Designed slides are drawn by the site in Munshi's fonts and colours, text on the chosen side, an optional
// background picture behind a dark (or cream) overlay. Picture slides show the uploaded picture; on phones the
// phone picture if there is one, otherwise the desktop picture cropped to the centre.
import type { PromoSlide } from "../../../lib/promo-model";

type Props = {
  slide: PromoSlide;
  /** auto: the phone picture by screen width (homepage); desktop or phone: forced (admin preview). */
  variant?: "auto" | "desktop" | "phone";
  /** Load the picture now (the first main slide); otherwise lazily. */
  eager?: boolean;
  /** Leave the picture out until the slide is first shown (later carousel slides). */
  deferred?: boolean;
};

export default function PromoSlideView({ slide, variant = "auto", eager = false, deferred = false }: Props) {
  const loading = eager ? "eager" : "lazy";
  const fetchPriority = eager ? "high" : "auto";
  if (slide.mode === "image") {
    const desktop = slide.imageDesktop || "";
    const phone = slide.imageMobile;
    const src = variant === "phone" && phone ? phone : desktop;
    return (
      <div className="promo-slide promo-picture">
        {deferred ? null : (
          <picture>
            {variant === "auto" && phone ? <source media="(max-width: 767px)" srcSet={phone} /> : null}
            <img src={src} alt={slide.alt} loading={loading} fetchPriority={fetchPriority} decoding="async" />
          </picture>
        )}
        {slide.sponsored ? <span className="promo-sponsored">Sponsored</span> : null}
      </div>
    );
  }
  return (
    <div className={`promo-slide promo-designed promo-bg-${slide.bg} promo-text-${slide.textSide}${slide.bgImage ? " has-image" : ""}`}>
      {slide.bgImage && !deferred ? (
        // eslint-disable-next-line @next/next/no-img-element -- decorative background, stored at display size
        <img className="promo-slide-bg" src={slide.bgImage} alt="" loading={loading} fetchPriority={fetchPriority} decoding="async" />
      ) : null}
      <div className="promo-copy">
        {slide.eyebrow ? <span className="promo-eyebrow">{slide.eyebrow}</span> : null}
        <strong className="promo-headline">{slide.headline}</strong>
        {slide.subtitle ? <span className="promo-subtitle">{slide.subtitle}</span> : null}
        {slide.cta ? <span className="promo-cta">{slide.cta} <span aria-hidden="true">→</span></span> : null}
      </div>
      {slide.sponsored ? <span className="promo-sponsored">Sponsored</span> : null}
    </div>
  );
}
