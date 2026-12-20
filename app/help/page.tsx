import ContactSection from "../components/ContactSection";
import { HELP_TEXT as T } from "../../lib/site-text";
import { pageMeta } from "../../lib/seo";

export const metadata = pageMeta({
  path: "/help",
  title: "Help and FAQ",
  description: "How to order, pay and cancel on Munshi Mart, how to sell with Munshi on WhatsApp, and what Munshi Konnect is. Answers to common questions.",
});

// Help/FAQ for buyers and sellers.
export default function HelpPage() {
  return (
    <section className="container section about-page">
      <h1>{T.title}</h1>
      <dl className="faq-list">
        {T.faq.map((item) => (
          <div key={item.q}><dt>{item.q}</dt><dd>{item.a}</dd></div>
        ))}
      </dl>
      <ContactSection heading="Still need help?" />
    </section>
  );
}
