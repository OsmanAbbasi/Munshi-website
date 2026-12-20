// Up to 2 initials in gold on a green tile with a gold border, for a store without a logo.
import { monogramInitials } from "../../lib/sale-text";
import Icon from "./Icon";

export default function StoreMonogram({ name, size = 48, className }: { name: string | null | undefined; size?: number; className?: string }) {
  const initials = monogramInitials(name);
  return (
    <span
      className={`store-monogram${className ? ` ${className}` : ""}`}
      style={{ width: size, height: size, fontSize: Math.round(size * (initials.length > 1 ? 0.38 : 0.46)) }}
      role="img"
      aria-label={name ? `${name} logo` : "Store logo"}
    >
      {initials || <Icon name="store" size={Math.round(size * 0.5)} />}
    </span>
  );
}
