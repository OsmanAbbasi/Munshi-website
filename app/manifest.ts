import type { MetadataRoute } from "next";

// The web manifest (served at /manifest.webmanifest and linked from every page). Icons: scripts/make-icons.mjs.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Munshi Mart",
    short_name: "Munshi Mart",
    description: "Pakistan's WhatsApp-native marketplace: independent stores in one place.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#12261F",
    theme_color: "#12261F",
    lang: "en-PK",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
