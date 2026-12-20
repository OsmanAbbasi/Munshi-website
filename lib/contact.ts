// Munshi's public contact details: the only phone numbers and email addresses any public page shows. One place, so
// they can be changed once. Sellers' numbers never appear.
// The seller support address is not here: it is for stores and Munshi Connect clients only (lib/seller-support.ts).
import { WHATSAPP_NUMBER } from "./brand";

export const CONTACT = {
  support: {
    label: "Support",
    who: "Munshi on WhatsApp",
    display: "+92 346 0392313",
    url: `https://wa.me/${WHATSAPP_NUMBER}`,
  },
  management: {
    label: "Management",
    display: "+92 319 9282619",
    url: "https://wa.me/923199282619",
  },
} as const;

export type ContactEmail = { label: string; address: string; url: string; note: string };
const email = (label: string, address: string, note: string): ContactEmail => ({ label, address, url: `mailto:${address}`, note });

/** Munshi's public email addresses, each with what it is for. */
export const EMAILS = {
  support: email("Support email", "support@munshipk.com", "Important matters for anyone: an order, a payment, your account or your safety."),
  inquiry: email("Inquiries", "inquiry@munshipk.com", "Questions about Munshi, partnerships or anything else."),
  complaints: email("Complaints and suggestions", "complaints@munshipk.com", "Tell us about a problem you faced, a review, or how we can do better."),
} as const;

/** The order emails are shown in: support first, inquiries first on /connect (people asking about Munshi Connect). */
export const emailOrder = (inquiryFirst = false): ContactEmail[] =>
  inquiryFirst ? [EMAILS.inquiry, EMAILS.support, EMAILS.complaints] : [EMAILS.support, EMAILS.inquiry, EMAILS.complaints];

/** Munshi's official social pages. Also the homepage Organization's sameAs. */
export const SOCIALS = [
  { name: "Instagram", handle: "@munshipk", url: "https://www.instagram.com/munshipk/" },
  { name: "Facebook", handle: "Munshipk", url: "https://www.facebook.com/profile.php?id=61597088710480" },
] as const;

/** The founder row, shown on /about only. */
export const FOUNDER = {
  label: "Founder",
  name: "M. Osman Abbasi",
  linkText: "LinkedIn",
  url: "https://www.linkedin.com/in/m-osman-abbasi-a3a4a6351/",
} as const;

/** The management number first on /connect; the support number first everywhere else. */
export const contactOrder = (managementFirst = false) =>
  managementFirst ? [CONTACT.management, CONTACT.support] : [CONTACT.support, CONTACT.management];
