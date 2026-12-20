import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/brand";

export const dynamic = "force-dynamic";

// AI training crawlers: they read every page and bring no buyers. Search engines
// (Googlebot, Bingbot), link previews (WhatsApp, facebookexternalhit) and fetches a person asks an assistant for
// (ChatGPT-User, Claude-User, Perplexity-User) stay allowed. Google-Extended and Applebot-Extended crawl nothing
// themselves; they only opt the site out of AI training.
const AI_TRAINING_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "CCBot",
  "Bytespider",
  "Amazonbot",
  "meta-externalagent",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "Timpibot",
  "ImagesiftBot",
  "Omgilibot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Device-local pages hold nothing crawlable, and the read-only POST
        // endpoints are not useful search results.
        disallow: ["/api/", "/cart", "/wishlist", "/go/", "/checkout", "/orders", "/questions", "/admin"],
      },
      { userAgent: AI_TRAINING_CRAWLERS, disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
