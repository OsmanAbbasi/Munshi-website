import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "./context/CartContext";
import Navbar from "./components/Navbar";
import { dealsEnabled } from "../lib/deals";
import Footer from "./components/Footer";
import CartDrawer from "./components/CartDrawer";
import WhatsAppButton from "./components/WhatsAppButton";
import { WHATSAPP_NUMBER, SITE_URL } from "../lib/brand";
import { themeScript } from "./components/ThemeToggle";
import SiteAnalytics from "./components/SiteAnalytics";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Munshi Mart — Pakistan's WhatsApp-native marketplace",
    template: "%s | Munshi Mart",
  },
  description:
    "Shop independent Pakistani stores, browse by category or store, and talk to sellers on WhatsApp. Listings are created by voice or text through Munshi, the WhatsApp assistant for sellers.",
  applicationName: "Munshi Mart",
  keywords: [
    "Pakistan marketplace",
    "online shopping Pakistan",
    "WhatsApp shopping",
    "independent stores Pakistan",
    "RC hobby Pakistan",
    "gaming PC Pakistan",
  ],
  // Icons come from the app/ file conventions (favicon.ico 16-48 px, icon.svg, icon1.png 192 px, apple-icon.png
  // 180 px; scripts/make-icons.mjs) and the web manifest from app/manifest.ts. No canonical or og:url here: metadata
  // merges shallowly, so they would be inherited by every page that sets none (lib/seo.ts pageMeta sets both).
  openGraph: {
    title: "Munshi Mart — Pakistan's WhatsApp-native marketplace",
    description:
      "Independent Pakistani stores in one marketplace. Ask Munshi by text, voice note or photo; orders and questions go through Munshi.",
    siteName: "Munshi Mart",
    locale: "en_PK",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Munshi Mart",
    description: "Bas poochho. Munshi dhoond dega. Pakistan's WhatsApp-native marketplace.",
  },
  robots: { index: true, follow: true },
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The Deals link shows only while the Deals page is on (cached 60 seconds).
  const deals = await dealsEnabled();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Applies the saved/system theme before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <CartProvider>
          <Navbar dealsEnabled={deals} />
          <main id="main-content">{children}</main>
          <Footer />
          <CartDrawer />
          <WhatsAppButton
            phoneNumber={WHATSAPP_NUMBER}
            message="Hi! I need help with Munshi Mart."
          />
        </CartProvider>
        <SiteAnalytics />
      </body>
    </html>
  );
}
