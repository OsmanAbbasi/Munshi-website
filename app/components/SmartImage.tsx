"use client";
// A picture with a fixed shape (no layout shift), lazy loading by default, a "load first" option
// for the main banner, and a fallback (an icon, initials or anything else) if the picture fails to load.
// Pictures are already stored at their display size (WebP), so they are served as they are.
import Image from "next/image";
import { useState, type ReactNode } from "react";
import Icon from "./Icon";

type Props = {
  src?: string | null;
  alt: string;
  /** CSS aspect ratio, for example "2 / 1". Leave out when the parent sets the size. */
  ratio?: string;
  sizes?: string;
  /** The main banner's first picture: preloaded instead of lazy. */
  loadFirst?: boolean;
  fallback?: ReactNode;
  className?: string;
};

export default function SmartImage({ src, alt, ratio, sizes = "100vw", loadFirst = false, fallback, className }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  const show = Boolean(src) && failed !== src;
  return (
    <span className={`smart-image${className ? ` ${className}` : ""}`} style={ratio ? { aspectRatio: ratio } : undefined}>
      {show ? (
        <Image
          src={src!}
          alt={alt}
          fill
          unoptimized
          sizes={sizes}
          {...(loadFirst ? { preload: true } : { loading: "lazy" as const })}
          onError={() => setFailed(src!)}
        />
      ) : (
        <span className="smart-image-fallback" role={alt ? "img" : undefined} aria-label={alt || undefined}>
          {fallback ?? <Icon name="photo" size={32} />}
        </span>
      )}
    </span>
  );
}
