// Shared hero background: a faint perspective grid, gentle wave
// lines and a few softly blurred light dots drifting slowly. Inline SVG and CSS only; decorative;
// all motion stops under prefers-reduced-motion (see globals.css).

const DOTS = [
  [8, 22, 3, 0], [18, 70, 2, 3], [27, 40, 4, 6], [36, 84, 2, 1], [46, 15, 3, 8], [55, 60, 2, 4], [63, 30, 4, 2],
  [71, 78, 3, 7], [79, 12, 2, 5], [86, 52, 4, 9], [92, 32, 2, 3], [96, 88, 3, 6], [12, 92, 2, 10],
] as const;

export default function HeroBackdrop() {
  return (
    <div className="hero-backdrop" aria-hidden="true">
      <svg className="hero-grid-svg" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <linearGradient id="hb-fade" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="0" y2="600">
            <stop offset="0" stopColor="currentColor" stopOpacity="0" />
            <stop offset="1" stopColor="currentColor" stopOpacity="1" />
          </linearGradient>
        </defs>
        {/* Perspective floor grid, converging to a point above the centre. */}
        <g className="hb-grid" stroke="url(#hb-fade)">
          {Array.from({ length: 17 }, (_, i) => <line key={`v${i}`} x1={600} y1={250} x2={-600 + i * 150} y2={600} />)}
          {[330, 370, 420, 480, 550].map((y) => <line key={`h${y}`} x1={0} y1={y} x2={1200} y2={y} />)}
        </g>
        <g className="hb-waves" fill="none">
          <path d="M-20 470 C 220 400, 420 540, 640 470 S 1040 400, 1220 460" />
          <path d="M-20 520 C 260 450, 460 590, 700 515 S 1080 455, 1220 505" />
          <path d="M-20 140 C 240 90, 480 190, 760 120 S 1100 80, 1220 130" />
        </g>
      </svg>
      {DOTS.map(([x, y, size, delay], i) => (
        <span key={i} className="hb-dot" style={{ left: `${x}%`, top: `${y}%`, width: size * 2, height: size * 2, animationDelay: `-${delay}s` }} />
      ))}
    </div>
  );
}
