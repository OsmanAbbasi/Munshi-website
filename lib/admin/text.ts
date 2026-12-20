// Admin panel and Stats texts. English first; kept out
// of components so they can be translated later.

export const ADMIN_TEXT = {
  title: "Admin",
  nav: { overview: "Overview", sellers: "Sellers", buyers: "Buyers", orders: "Orders", fees: "Fees", moderation: "Moderation", disputes: "Order disputes", trust: "Verification", protected: "Munshi Protected", search: "Search and featured", banners: "Homepage banners", categories: "Categories", sales: "Sales", reviews: "Review disputes", integrations: "Store integrations", studio: "Studio", plans: "Plans", traffic: "Traffic", audit: "Audit log" },
  search: "Search",
  save: "Save",
  saved: "Saved.",
  none: "Nothing here yet.",
  defaultPlan: "Default plan",
  usageWarning: (what: string, pct: number) => `${what} is at ${pct}% of the free limit. Plan an upgrade or a clean-up before it reaches 100%.`,
};

export const LIMIT_LABELS: Record<string, string> = {
  listings_per_day: "New listings a day",
  imports_per_day: "Catalogue imports a day",
  // Photo searches are Studio's image_searches limit (per store type, not per plan).
  image_searches: "Picture searches a day (Studio limit)",
  ai_generations: "AI pictures a day (Studio limit)",
  buyer_searches_per_day: "Product searches a day (personal chat)",
  group_searches_per_day: "Product searches a day (groups)",
  inquiries_per_day: "New questions a day",
};

export const CHANNEL_LABELS: Record<string, string> = { wa_personal: "WhatsApp (personal)", wa_group: "WhatsApp (groups)", web_mart: "Munshi Mart website", konnect: "Munshi Konnect" };

export const STATS_TEXT = {
  title: "Stats",
  intro: "How buyers found your store. The current month updates daily; earlier months are final.",
  searches: "Searches you appeared in",
  impressions: "Times your products were shown",
  views: "Product page views",
  clicks: "Clicks",
  orders: "Orders",
  topSearched: "Most shown products",
  topOrdered: "Most ordered products",
  missed: "Searches in your category that found nothing",
  missedHint: "Buyers looked for these and found nothing on Munshi. Consider listing them.",
  inProgress: "(this month so far)",
};

export const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
export const bytes = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(2)} GB` : `${(n / 1024 ** 2).toFixed(1)} MB`);
