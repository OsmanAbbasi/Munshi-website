export const BRAND = "Munshi Mart";
export const TAGLINE = "Har dukaan ka digital munshi";

// Canonical public origin, used for metadata, sitemap, robots, structured data and share links.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://munshipk.com").replace(/\/+$/, "");

// Existing platform contact. Individual seller contacts need an explicitly public field.
export const WHATSAPP_NUMBER = "923460392313";
export const SELL_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Assalam o Alaikum! I want to list my product on Munshi Mart.")}`;
