import ContactSection from "../components/ContactSection";
import { pageMeta } from "../../lib/seo";

export const metadata = pageMeta({
  path: "/contact",
  title: "Contact Munshi",
  description: "Contact Munshi Mart: WhatsApp support, management and email. Questions about products and orders go through Munshi, never a seller's own number.",
});

// The shared contact section, support number first.
export default function ContactPage() {
  return (
    <section className="container section about-page">
      <h1>Contact Munshi</h1>
      <ContactSection heading="How to reach us" />
    </section>
  );
}
