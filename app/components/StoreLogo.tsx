// A store's logo (its store picture) in a square tile, or StoreMonogram when it has none or the
// picture fails to load. Used on Meet the stores, store cards, the store page and next to "Sold by".
import SmartImage from "./SmartImage";
import StoreMonogram from "./StoreMonogram";

export default function StoreLogo({ name, src, size = 40, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  if (!src) return <StoreMonogram name={name} size={size} className={className} />;
  return (
    <span className={`store-logo${className ? ` ${className}` : ""}`} style={{ width: size, height: size }}>
      <SmartImage src={src} alt={`${name} logo`} sizes={`${size}px`} fallback={<StoreMonogram name={name} size={size} />} />
    </span>
  );
}
