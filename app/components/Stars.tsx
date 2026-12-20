// Star ratings: whole and half stars drawn with CSS, with a text label for screen readers.
export default function Stars({ value, size = 14, label }: { value: number; size?: number; label?: string }) {
  const clamped = Math.max(0, Math.min(5, value));
  return (
    <span className="stars" role="img" aria-label={label || `${clamped.toFixed(1)} out of 5 stars`} style={{ "--size": `${size}px`, "--fill": `${(clamped / 5) * 100}%` } as React.CSSProperties}>
      <span className="stars-empty" aria-hidden="true">★★★★★</span>
      <span className="stars-full" aria-hidden="true">★★★★★</span>
    </span>
  );
}

/** "★ 4.6 (12)" for listing cards. */
export function RatingBadge({ average, count }: { average: number; count: number }) {
  return (
    <span className="rating-badge" aria-label={`Rated ${average.toFixed(1)} out of 5 from ${count} ${count === 1 ? "rating" : "ratings"}`}>
      <span aria-hidden="true">★ {average.toFixed(1)}</span> <span className="muted" aria-hidden="true">({count})</span>
    </span>
  );
}
