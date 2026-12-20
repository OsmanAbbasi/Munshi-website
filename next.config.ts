import type { NextConfig } from "next";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SECURITY_HEADERS } from "./lib/security-headers";

// Homepage hero: a supplied bag image replaces the drawn bag when the file exists at build time.
const bagHero = existsSync(join(process.cwd(), "public", "brand", "bag-hero.webp"));
// /about background and the /connect coin: each page draws its own fallback when the file is missing.
const aboutBg = existsSync(join(process.cwd(), "public", "brand", "about-bg.webp"));
const mCoin = existsSync(join(process.cwd(), "public", "brand", "m-coin.webp"));

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  env: { MUNSHI_BAG_HERO: bagHero ? "1" : "", MUNSHI_ABOUT_BG: aboutBg ? "1" : "", MUNSHI_M_COIN: mCoin ? "1" : "" },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/v1/object/**",
      },
      {
        protocol: "https",
        hostname: "**.supabase.in",
        pathname: "/storage/v1/object/**",
      },
      // Allow common CDN/image hosting for seller uploads
      {
        protocol: "https",
        hostname: "**.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
