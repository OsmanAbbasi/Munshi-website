// The Munshi logo: an "M" monogram with an underline, in a ring.
export const LOGO_COLORS = { ink: "#E9A23B", ground: "#12261F" } as const;

/** The M and its underline alone, flat, in currentColor (the /connect tier watermark). Decorative. */
export function MunshiMonogram({ className }: { className?: string }) {
  return (
    <svg viewBox="224 224 352 404" className={className} aria-hidden="true" focusable="false" fill="currentColor">
      <polygon points="224,224 304,224 400,380 496,224 576,224 576,560 496,560 496,360 424,480 376,480 304,360 304,560 224,560" />
      <rect x="224" y="600" width="352" height="28" rx="14" />
    </svg>
  );
}

/** The header logo's gold gradient. Its id is used once per page. */
const GOLD_ID = "munshi-logo-gold";

export default function MunshiLogo({ size = 44, title, className, gold = false }: { size?: number; title?: string; className?: string; gold?: boolean }) {
  const ink = gold ? `url(#${GOLD_ID})` : LOGO_COLORS.ink;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 800 800"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      {gold ? (
        <defs>
          <linearGradient id={GOLD_ID} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FBE7A6" />
            <stop offset=".5" stopColor="#ECBF55" />
            <stop offset="1" stopColor="#C98A2C" />
          </linearGradient>
        </defs>
      ) : null}
      <circle cx="400" cy="400" r="392" fill={LOGO_COLORS.ground} />
      <circle cx="400" cy="400" r="356" fill="none" stroke={ink} strokeWidth="24" />
      <polygon
        fill={ink}
        points="224,224 304,224 400,380 496,224 576,224 576,560 496,560 496,360 424,480 376,480 304,360 304,560 224,560"
      />
      <rect x="224" y="600" width="352" height="28" rx="14" fill={ink} />
    </svg>
  );
}
