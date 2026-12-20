// The very small "Featured" tag for stores an admin features (Konnect and Munshi Mart pages).
export default function FeaturedTag({ on }: { on?: boolean }) {
  if (!on) return null;
  return <span className="featured-tag">Featured</span>;
}
