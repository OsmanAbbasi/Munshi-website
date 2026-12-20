// Homepage hero illustration: the tilted yellow bag with gradient
// shading, a highlight edge, a soft drop shadow and a warm glow behind it, the M monogram and
// "munshi mart" on the bag, gently floating; one round glass badge. If public/brand/bag-hero.webp
// exists at build time (next.config.ts sets MUNSHI_BAG_HERO), that image replaces the drawn bag,
// at a fixed size so nothing shifts. Purely decorative.
// Gold restyle: warm gold gradients, and a flat printed emblem on
// the front (the header logo's design: dark green circle, gold M and underline; no photo, no glow),
// skewed like the front face so it looks printed on the bag.
import Image from "next/image";

const USE_IMAGE = process.env.MUNSHI_BAG_HERO === "1";

function Bag() {
  return (
    <svg className="bag-svg" viewBox="0 0 300 380" width="300" height="380" focusable="false">
      <defs>
        <linearGradient id="bag-front" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FBE9AE" />
          <stop offset=".45" stopColor="#ECC362" />
          <stop offset="1" stopColor="#C98A2C" />
        </linearGradient>
        <linearGradient id="bag-side" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B57A24" />
          <stop offset="1" stopColor="#8A5A1A" />
        </linearGradient>
        <linearGradient id="bag-handle" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D9A645" />
          <stop offset=".5" stopColor="#F8E3A0" />
          <stop offset="1" stopColor="#B98330" />
        </linearGradient>
        <linearGradient id="bag-shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".55" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Handles behind the bag. */}
      <path d="M92 118 C 92 40, 168 40, 168 118" fill="none" stroke="url(#bag-handle)" strokeWidth="13" strokeLinecap="round" />
      <path d="M140 112 C 140 44, 210 44, 210 112" fill="none" stroke="url(#bag-handle)" strokeWidth="11" strokeLinecap="round" opacity=".85" />
      {/* Side gusset and front panel. */}
      <path d="M232 104 L 268 120 L 262 352 L 228 368 Z" fill="url(#bag-side)" />
      <path d="M48 104 L 232 104 L 228 368 L 40 358 Z" fill="url(#bag-front)" />
      {/* Highlight edge and soft shine. */}
      <path d="M48 104 L 232 104" stroke="#FFF6D8" strokeWidth="3" strokeLinecap="round" />
      <path d="M50 110 L 40 352" stroke="#FFF6D6" strokeOpacity=".7" strokeWidth="2.5" />
      <path d="M58 114 L 104 114 L 92 350 L 48 346 Z" fill="url(#bag-shine)" opacity=".5" />
      {/* Fold line near the bottom. */}
      <path d="M52 330 Q 140 338 226 334" stroke="#9C6A22" strokeOpacity=".45" strokeWidth="2" fill="none" />
      {/* The printed emblem and the name. The skew follows the front face: its sides lean about
          1.4 degrees and its bottom edge drops about 1.5 degrees to the right. */}
      <g className="bag-emblem" transform="translate(140 182) skewY(1.5) skewX(-1.4) scale(1.12)">
        <circle r="34" fill="#10261F" />
        <circle r="29" fill="none" stroke="#E9B949" strokeWidth="2.6" />
        <polygon fill="#E9B949" points="-15,-15 -9.6,-15 0,1 9.6,-15 15,-15 15,14 9.6,14 9.6,-5 2.4,7 -2.4,7 -9.6,-5 -9.6,14 -15,14" />
        <rect x="-15" y="17.5" width="30" height="2.6" rx="1.3" fill="#E9B949" />
      </g>
      <text x="140" y="262" textAnchor="middle" className="bag-word">munshi</text>
      <text x="140" y="296" textAnchor="middle" className="bag-word light">mart.</text>
    </svg>
  );
}

export default function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="art-glow" />
      <div className="art-ring ring-a" />
      <div className="art-ring ring-b" />
      <span className="art-spark spark-one" />
      <span className="art-spark spark-two" />
      <div className="art-bag-float">
        {USE_IMAGE ? (
          <Image src="/brand/bag-hero.webp" alt="" width={300} height={380} className="bag-image" priority={false} />
        ) : (
          <Bag />
        )}
      </div>
      <div className="art-badge">
        A good find
        <br />
        <strong>starts here. ↗</strong>
      </div>
    </div>
  );
}
