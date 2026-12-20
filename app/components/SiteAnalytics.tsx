"use client";
// Vercel Web Analytics: cookieless page-view counts for the
// public site. Private pages (admin, seller dashboard, accounts, orders, questions, checkout)
// are not counted, and query strings are dropped so search words never leave the site.
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

const PRIVATE = /^\/(?:admin|seller\/(?:dashboard|account|register|signin|reset-password)|account|signin|orders|questions|checkout)(?:\/|$)/;

function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  const url = new URL(event.url);
  if (PRIVATE.test(url.pathname)) return null;
  return { ...event, url: `${url.origin}${url.pathname}` };
}

export default function SiteAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
