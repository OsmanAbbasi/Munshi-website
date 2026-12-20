// Text for the site structure, Munshi Konnect, the Munshi Connect page, About and Help. English first; kept out of components so it can be
// translated to Urdu later. No technical names on public pages.

// Names: Konnect and Connect always appear with their short description.
export const NAMES = {
  mart: { name: "Munshi Mart", short: "Mart", description: "Shop from Pakistani sellers" },
  konnect: { name: "Munshi Konnect", short: "Konnect", description: "Search every store in one place" },
  connect: { name: "Munshi Connect", short: "Connect", description: "Munshi for your own website" },
} as const;

export const POWERED_BY = "Powered by Munshi";

export const KONNECT_TEXT = {
  title: "Munshi Konnect",
  intro: "Search Munshi Mart and our partner stores together, the way Munshi does on WhatsApp.",
  placeholder: 'Kya chahiye? Try "100A ESC" or "2212 motor"',
  search: "Search",
  mart: "On Munshi Mart",
  martNote: "Order these through Munshi Mart, as usual.",
  partners: "From partner stores",
  partnersNote: "Prices and stock are as shown on each store's site when we last checked. Buying happens on the store's own website.",
  priceAsOf: (price: string | null, date: string) => (price ? `${price}, as of ${date}` : `Listed as of ${date}`),
  visit: "Visit store ↗",
  noMart: "No matching Munshi Mart listings.",
  moreMart: "See more on Munshi Mart",
  noPartners: "No partner store had a match.",
  noPartnerStores: "Partner stores will appear here as they join Munshi Konnect.",
  unavailable: (stores: string) => `Could not check right now: ${stores}.`,
  liveSkipped: "Some stores could not be checked right now because of high demand. Try again in a few minutes.",
  tooShort: "Type at least two letters.",
  tooMany: "Too many searches in a short time. Please wait a few minutes.",
  error: "Search is not available right now. Please try again shortly.",
  // Below the hero.
  howTitle: "How Konnect works",
  how: [
    { title: "Search once", text: "Type what you need, in your own words." },
    { title: "Munshi checks every store", text: "Munshi Mart and our partner stores, together." },
    { title: "Go straight to the product", text: "Order on Munshi Mart, or visit the store's own page." },
  ],
  ctaTitle: "Is your store missing from Konnect?",
  ctaButton: "Get your store on Munshi Connect",
};

export const CONNECT_TEXT = {
  title: "Munshi Connect",
  intro: [
    "Munshi Connect brings Munshi to your own store. Your buyers can ask about your products on WhatsApp in their own language, and you can list and update products by voice note, text or photo, without changing how you run your website.",
    "WooCommerce stores first; other platforms on request.",
  ],
  banners: [
    "Start with a free 1-month pilot. Then choose Standard or Premium.",
    "Founding partners: 50% off for the first 6 months. Limited to the first 10 stores.",
  ],
  rollout: "Rolling out early 2027. Pilots open now",
  tiers: [
    {
      name: "Pilot",
      price: "Free for 1 month",
      features: [
        { text: "Either buyer search on your store's products through Munshi, or the seller side (list and manage products by WhatsApp), chosen together with Munshi" },
        { text: "Runs on Munshi's WhatsApp number" },
      ],
    },
    {
      name: "Munshi Standard",
      price: "Rs 3,000 / month",
      features: [
        { text: "List products by voice note, text or photo", website: true },
        { text: "Import PDF, Excel or CSV price lists", website: true },
        { text: "Manage stock, prices and photos", website: true },
        { text: "See your inventory on WhatsApp" },
        { text: "Works on Munshi's number or on your store's own number" },
      ],
    },
    {
      name: "Munshi Premium",
      price: "Rs 8,000 / month",
      featured: true, // the highlighted plan on /connect
      features: [
        { text: "Everything in Standard" },
        { text: "The buyer assistant: buyers search your catalogue and get answers on WhatsApp, in their own language" },
        { text: "Order handling" },
        { text: "Custom requirements on request" },
      ],
    },
  ] as { name: string; price: string; featured?: boolean; features: { text: string; website?: boolean }[] }[],
  fairUse: "Fair use applies.",
  messageCharges: "On your store's own WhatsApp number, WhatsApp's message charges, if any, are billed separately.",
  talk: "Talk to us",
  stepsTitle: "How setup works",
  steps: ["Contact us", "Choose your pilot features", "We connect your store", "A 1-month pilot", "Choose a plan"],
  faqTitle: "Questions",
  faq: [
    { q: "Do I need to change my website?", a: "No. Munshi works with your existing store. We connect to it with your permission; your website stays as it is." },
    { q: "Can I keep my WhatsApp number?", a: "Yes. You can run on Munshi's number, or on your store's own number on Standard and Premium." },
    { q: "Who sees my store's data?", a: "Only you and Munshi. Munshi uses your products to answer buyers and never shares your data with other stores." },
    { q: "What happens after the pilot?", a: "You choose Standard or Premium, or stop. Nothing is charged for the pilot." },
    { q: "Can I cancel?", a: "Yes, any time. Tell us on WhatsApp or by email." },
  ],
  formTitle: "Ask to join",
  formIntro: "Tell us about your store and we'll get back to you on WhatsApp. Never send website passwords or keys here; we never ask for them in this form.",
  signInFirst: "Sign in with your WhatsApp number first, so we can reach you on a verified number.",
  signIn: "Sign in with WhatsApp",
  fields: {
    store_name: "Store name",
    website_url: "Website address",
    platform: "Platform",
    plan: "What are you interested in?",
    contact_name: "Your name",
    phone: "WhatsApp number (verified)",
    email: "Email (optional)",
    message: "Message (optional)",
  },
  platforms: [["woocommerce", "WooCommerce"], ["shopify", "Shopify"], ["wix", "Wix"], ["other", "Other"], ["not_sure", "Not sure"]] as [string, string][],
  plans: [["pilot", "The free pilot"], ["standard", "Munshi Standard"], ["premium", "Munshi Premium"], ["not_sure", "Not sure yet"]] as [string, string][],
  send: "Send request",
  sending: "Sending…",
  sent: "Thank you. We'll contact you on WhatsApp soon.",
  // Shown only after a sent request, with the seller support address from the server (never on the public page).
  sellerSupport: "Once you're set up, write to Munshi's seller support for help with your integration:",
};

// The About page.
export const ABOUT_TEXT = {
  title: "About Munshi",
  tagline: "Har dukaan ka digital munshi.",
  intro: "Munshi is an AI sales assistant on WhatsApp that helps Pakistan's sellers list products, manage stock and answer buyers, in their own language.",
  missionTitle: "Our mission",
  mission: "To give every Pakistani seller, from a market shop to an online store, a digital munshi that runs their sales from WhatsApp.",
  visionTitle: "Our vision",
  vision: "A Pakistan where any shop can sell online just by speaking, and any buyer can find what they need just by asking.",
  whatTitle: "What we do",
  what: [
    { name: "Munshi Mart", href: "/", text: "An online store for sellers without a website, built by voice note." },
    { name: "Munshi Konnect", href: "/konnect", text: "One search across Munshi Mart and our partner stores." },
    { name: "Munshi Connect", href: "/connect", text: "Munshi working for a store's own website and WhatsApp." },
  ],
  howTitle: "How it works",
  how: [
    { title: "Speak or type", text: "A seller sends a voice note, a message or a price list." },
    { title: "Munshi lists it", text: "Munshi writes the listing, and the seller approves it." },
    { title: "Buyers ask, Munshi finds", text: "Buyers search in their own language and order through Munshi." },
  ],
  valuesTitle: "What we stand for",
  values: [
    { title: "Seller first", text: "Built around how Pakistani sellers already work." },
    { title: "Built for Pakistan", text: "Urdu, English, Punjabi, Sindhi and Pashto." },
    { title: "Trust and privacy", text: "We never ask for passwords, card details or PINs, and every order and message is recorded." },
    { title: "People stay in control", text: "Nothing is published or confirmed without the seller's approval." },
  ],
  recognitionTitle: "Recognition",
  leadershipTitle: "Leadership",
  leadership: "Founded and led by M. Osman Abbasi.",
  contactTitle: "Contact",
};

/** Awards and recognition on /about: edit this one line to update it. */
export const RECOGNITION = "Winner, Build2Launch startup pitching competition, National Incubation Center (NIC) Karachi, 2026.";

export const HELP_TEXT = {
  title: "Help",
  faq: [
    { q: "How do I order?", a: "Add products to your cart and choose Checkout. Sign in with your WhatsApp number, add a delivery address, and place the order. Each store confirms its own order through Munshi, and we tell you on WhatsApp." },
    { q: "How do I pay?", a: "Cash on delivery: pay the rider when your order arrives." },
    { q: "Can I cancel an order?", a: "Yes, until the store confirms it. Open Your orders and choose Cancel order, or reply on WhatsApp: Cancel and the order number." },
    { q: "Can I contact the store myself?", a: "Questions and orders go through Munshi, so every order is recorded. Ask Munshi on WhatsApp about any product." },
    { q: "How do I sell on Munshi Mart?", a: "Message Munshi on WhatsApp, or register on the website. Listing is free." },
    { q: "What is Munshi Konnect?", a: "A search across Munshi Mart and partner stores in one place. Buying from a partner store happens on that store's own website." },
  ],
};
