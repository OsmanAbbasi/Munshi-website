// The store tier order shared by Meet the stores and, later, the Deals page:
// 1 Featured and Verified, 2 Featured only, 3 Verified only, 4 every other store. Featured is the admin's flag
// (featured_rank with an optional future end), Verified is the store's badge.
export type TierStore = { featured?: boolean; verified_badge?: boolean };

export const storeTier = (s: TierStore): 1 | 2 | 3 | 4 => (s.featured && s.verified_badge ? 1 : s.featured ? 2 : s.verified_badge ? 3 : 4);

/** Tier first, then the given order (a stable sort keeps the current order within a tier). */
export function byTier<T>(items: T[], store: (item: T) => TierStore): T[] {
  return items.map((item, i) => ({ item, i, tier: storeTier(store(item)) })).sort((a, b) => a.tier - b.tier || a.i - b.i).map((x) => x.item);
}
