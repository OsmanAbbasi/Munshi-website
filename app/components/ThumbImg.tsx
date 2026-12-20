"use client";
// A small list picture (72 px Konnect and saved-search rows): the Munshi photo's small copy first (lib/thumbs.ts), then the
// full photo, then nothing. Other stores' pictures are shown as they are.
import { useState } from "react";
import { photoChoices } from "../../lib/thumbs";

export default function ThumbImg({ src, className, size = 72 }: { src: string; className?: string; size?: number }) {
  const [failed, setFailed] = useState<string[]>([]);
  const shown = photoChoices(src).find((url) => !failed.includes(url));
  if (!shown) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={shown}
      className={className}
      src={shown}
      alt=""
      loading="lazy"
      width={size}
      height={size}
      onError={() => setFailed((list) => (list.includes(shown) ? list : [...list, shown]))}
    />
  );
}
