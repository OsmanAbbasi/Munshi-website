// The banner frame. 12 px corners, a faint gold border, hidden overflow; the same look in
// both themes. `ratio` keeps a fixed shape (no layout shift while pictures load).
import type { CSSProperties, ReactNode } from "react";

export default function PromoFrame({ ratio, className, children, label }: { ratio?: string; className?: string; children: ReactNode; label?: string }) {
  const style: CSSProperties | undefined = ratio ? { aspectRatio: ratio } : undefined;
  return (
    <div className={`promo-frame${className ? ` ${className}` : ""}`} style={style} aria-label={label} role={label ? "group" : undefined}>
      {children}
    </div>
  );
}
