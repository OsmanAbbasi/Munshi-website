"use client";
import Image from "next/image";
import { useState } from "react";
import Icon from "./Icon";
import { photoChoices } from "../../lib/thumbs";
export default function ProductImage({
  src,
  alt,
  priority = false,
  small = false,
}: {
  src?: string;
  alt: string;
  priority?: boolean;
  /** Cards and lists: the photo's small copy first (lib/thumbs.ts), then the full photo if the copy is missing. */
  small?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const shown = photoChoices(src, small).find((url) => !failed.includes(url));
  return (
    <div className="product-image">
      {shown ? (
        <Image
          key={shown}
          src={shown}
          alt={alt}
          fill
          unoptimized
          priority={priority}
          sizes="(max-width: 600px) 50vw, (max-width: 1000px) 33vw, 25vw"
          onError={() => setFailed((list) => (list.includes(shown) ? list : [...list, shown]))}
        />
      ) : (
        <div className="missing-image">
          <Icon name="photo" size={38} />
          <span>No image available</span>
        </div>
      )}
    </div>
  );
}
