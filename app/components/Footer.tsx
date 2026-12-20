import Link from "next/link";
import Icon from "./Icon";
import MunshiLogo from "./MunshiLogo";
import { SELL_URL } from "../../lib/brand";
import { NAMES, POWERED_BY } from "../../lib/site-text";
import ContactSection from "./ContactSection";
import SocialLinks from "./SocialLinks";
export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-top">
        <div>
          <Link href="/" className="brand">
            <MunshiLogo size={46} className="brand-logo" />
            <span>
              munshi<span className="brand-mart">mart</span>
            </span>
          </Link>
          <p>
            A marketplace for independent Pakistani stores. Questions and
            orders go through Munshi.
          </p>
          <SocialLinks className="footer-social" />
        </div>
        <div>
          <h3>Munshi</h3>
          <Link href="/">{NAMES.mart.short}: {NAMES.mart.description}</Link>
          <Link href="/konnect">{NAMES.konnect.short}: {NAMES.konnect.description}</Link>
          <Link href="/connect">{NAMES.connect.short}: {NAMES.connect.description}</Link>
          <Link href="/about">About</Link>
          <Link href="/stores">Browse stores</Link>
        </div>
        <div>
          <h3>Help</h3>
          <Link href="/help">Help and FAQ</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/orders">Your orders</Link>
          <Link href="/seller/terms">Seller terms</Link>
        </div>
        <div>
          <h3><Link href="/seller">Sell on Munshi Mart</Link></h3>
          <p>
            List your products free by talking
            <br />
            to Munshi on WhatsApp.
          </p>
          <a
            href={SELL_URL}
            target="_blank"
            rel="noreferrer"
            className="footer-cta"
          >
            Let’s talk on WhatsApp <Icon name="arrow" size={16} />
          </a>
        </div>
      </div>
      <div className="container footer-contact">
        <ContactSection compact />
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} Munshi Mart</span>
        <span>{POWERED_BY}</span>
      </div>
    </footer>
  );
}
