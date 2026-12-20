"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "../context/CartContext";
import SearchBar from "./SearchBar";
import Icon from "./Icon";
import MunshiLogo from "./MunshiLogo";
import ThemeToggle from "./ThemeToggle";
import { TEXT } from "../../lib/accounts/text";
import { NAMES } from "../../lib/site-text";

// Mart, Konnect, Connect and About, each name with its short description.
const MART_PATHS = ["/products", "/stores", "/seller/"];
/** `dealsEnabled` shows the Deals link (after Connect, before About) only while the Deals page is on. */
export default function Navbar({ dealsEnabled = false }: { dealsEnabled?: boolean }) {
  const { totalItems, toggleCart, wishlistCount } = useCart();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileOpen) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMobileOpen(false);
      menuToggle.current?.focus();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [mobileOpen]);
  return (
    <>
      <div className="announcement">
        <Link href="/seller">Sell on Munshi Mart: list your products free ↗</Link>
      </div>
      <header className="site-header">
        <div className="container header-main">
          <Link href="/" className="brand" aria-label="Munshi Mart home">
            <MunshiLogo size={46} className="brand-logo" gold />
            <span>
              munshi<span className="brand-mart">mart</span>
              <small>HAR DUKAAN KA DIGITAL MUNSHI</small>
            </span>
          </Link>
          <div className="header-search">
            <SearchBar key={pathname} />
          </div>
          <div className="header-actions">
            <ThemeToggle />
            <Link
              href="/wishlist"
              className="wishlist-toggle"
              aria-label={`Open wishlist, ${wishlistCount} saved items`}
            >
              <Icon name="heart" />
              <span className="cart-count">{wishlistCount}</span>
            </Link>
            <Link href="/account" className="header-account">
              {TEXT.account}
            </Link>
            <button
              onClick={toggleCart}
              className="cart-toggle"
              id="cart-toggle-btn"
              aria-label={`Open cart, ${totalItems} items`}
            >
              <Icon name="bag" />
              <span className="cart-count">{totalItems}</span>
            </button>
            <button
              className="mobile-menu-btn"
              ref={menuToggle}
              aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              <Icon name={mobileOpen ? "close" : "menu"} />
            </button>
          </div>
        </div>
        <div className="header-nav">
          <div className="container nav-inner">
            <nav aria-label="Main navigation">
              <Link
                href="/"
                className="nav-named"
                aria-current={pathname === "/" || MART_PATHS.some((p) => pathname.startsWith(p) && !pathname.startsWith("/seller/dashboard")) ? "page" : undefined}
              >
                {NAMES.mart.short}
                <small>{NAMES.mart.description}</small>
              </Link>
              <Link href="/konnect" className="nav-named" aria-current={pathname.startsWith("/konnect") ? "page" : undefined}>
                {NAMES.konnect.short}
                <small>{NAMES.konnect.description}</small>
              </Link>
              <Link href="/connect" className="nav-named" aria-current={pathname.startsWith("/connect") ? "page" : undefined}>
                {NAMES.connect.short}
                <small>{NAMES.connect.description}</small>
              </Link>
              {dealsEnabled ? (
                <Link href="/deals" aria-current={pathname.startsWith("/deals") ? "page" : undefined}>
                  Deals
                </Link>
              ) : null}
              <Link href="/about" aria-current={pathname.startsWith("/about") ? "page" : undefined}>
                About
              </Link>
            </nav>
          </div>
        </div>
        {mobileOpen && (
          <div className="mobile-nav container" id="mobile-nav">
            <SearchBar key={pathname} onSearch={() => setMobileOpen(false)} />
            <nav aria-label="Mobile navigation">
              {[
                ["/", `${NAMES.mart.short}: ${NAMES.mart.description}`],
                ["/konnect", `${NAMES.konnect.short}: ${NAMES.konnect.description}`],
                ["/connect", `${NAMES.connect.short}: ${NAMES.connect.description}`],
                ...(dealsEnabled ? [["/deals", "Deals"]] : []),
                ["/about", "About"],
                ["/cart", "Your cart"],
                ["/orders", "Your orders"],
                ["/questions", "Your questions"],
                ["/wishlist", "Your wishlist"],
                ["/account", TEXT.account],
              ].map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                >
                  {label}
                  <Icon name="arrow" size={16} />
                </Link>
              ))}
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
