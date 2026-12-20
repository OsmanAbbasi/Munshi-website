// Munshi Mart Seller Terms. The public contact is the support email only; signed-in stores see the seller
// support address in their dashboard. When the text changes, change SELLER_TERMS_VERSION (lib/accounts/text.ts)
// so each seller's accepted version is recorded.

export type TermsBlock = { text: string } | { list: string[] };
export type TermsSection = { title: string; blocks: TermsBlock[] };

export const TERMS_EFFECTIVE = "1 January 2027";
// The same address as EMAILS.support in lib/contact.ts (tests/contact-emails.test.mjs checks they match).
export const SUPPORT_EMAIL = "support@munshipk.com";

export const TERMS_INTRO =
  "These terms are the agreement between you, as a seller, and Munshi when you sell on Munshi Mart or through Munshi on WhatsApp.";

export const TERMS: TermsSection[] = [
  {
    title: "1. About these terms and your account",
    blocks: [
      { text: "1.1 Munshi is operated by Munshi (founder: M. Osman Abbasi), Pakistan (“Munshi”, “we”). Munshi Mart is Munshi’s online marketplace. Munshi on WhatsApp is the assistant you use to list products and receive orders." },
      { text: "1.2 By registering as a seller, or by listing a product through Munshi on WhatsApp, you agree to these terms. If you don’t agree, don’t register or list products." },
      { text: "1.3 One store per WhatsApp number. You register with your store name, a WhatsApp number that you verify by sending a code to Munshi, and a password. The number must be yours, or your business’s." },
      { text: "1.4 You must give true information about yourself and your store, and keep it up to date." },
      { text: "1.5 You are responsible for everything done through your account and your verified WhatsApp number, including by your staff. Keep your password private, and tell us straight away if you think someone else is using your account." },
    ],
  },
  {
    title: "2. What you can sell and your listings",
    blocks: [
      { text: "2.1 You may only list products that are legal to sell in Pakistan, that you own or have the right to sell, and that you can actually deliver." },
      { text: "2.2 You must not list:" },
      {
        list: [
          "weapons, ammunition, explosives or their parts",
          "drugs, controlled substances, or medicines that need a prescription",
          "counterfeit, fake or copied branded goods",
          "stolen goods",
          "adult or sexual content",
          "dangerous or hazardous materials",
          "anything that needs a government licence you don’t hold",
          "anything else Pakistani law forbids",
        ],
      },
      { text: "2.3 Every listing must be accurate: the product’s name, price, stock, condition (new or used) and specifications. Photos must show the actual product or an accurate image of it." },
      { text: "2.4 Munshi helps write your listings. It turns your voice notes, messages and price lists into drafts, and can suggest product photos found online. Nothing is published until you reply “Publish” or publish it on the website. Once you publish, you are responsible for the listing being correct." },
      { text: "2.5 Only use photos you own or have permission to use. If Munshi suggests a photo from the internet, check that it shows your exact product before you approve it." },
      { text: "2.6 Keep your stock and prices up to date. If something sells out, update it or unpublish it." },
      { text: "2.7 Munshi Studio can edit your product pictures for you (background, logo and text). You’re responsible for the pictures you publish, including pictures Munshi finds online." },
    ],
  },
  {
    title: "3. Orders, delivery and payments",
    blocks: [
      { text: "3.1 When a buyer places an order, Munshi sends it to your verified WhatsApp number and shows it in your seller dashboard. Confirm or cancel each order within 24 hours. Orders left unanswered for 48 hours may be cancelled automatically." },
      { text: "3.2 Confirm an order only if you have the product in stock and can deliver it. Once you confirm, you must sell at the price shown when the buyer ordered." },
      { text: "3.3 When you confirm an order, you receive the buyer’s name, phone number and delivery address. You may use them only to deliver that order (see section 5)." },
      { text: "3.4 Deliver the product as described in your listing, and update the order’s status (shipped, delivered) on WhatsApp or in your dashboard." },
      { text: "3.5 If you have to cancel an order, give a true reason. Frequent cancellations after confirming may lower your store’s ranking or lead to suspension." },
      { text: "3.6 Payments go directly from the buyer to you. You choose which methods to offer: cash on delivery, or manual transfer to a bank account, JazzCash or Easypaisa account you add. Munshi does not collect or hold buyers’ money." },
      { text: "3.7 For manual transfers, check the buyer’s payment proof honestly, and mark the order paid only once the money has reached you." },
      { text: "3.8 Returns, refunds and warranty follow the policy you set in your store FAQ, which buyers can see before ordering. You must honour that policy and Pakistani consumer protection law." },
    ],
  },
  {
    title: "4. Fees",
    blocks: [
      { text: "4.1 Listing products on Munshi Mart is free." },
      { text: "4.2 Munshi charges a fee for each order you confirm. The fee is set by your plan and shown in your seller dashboard. On the standard plan it is 5% of the order total, with a minimum of Rs 50 per order." },
      { text: "4.3 Launch period: no fees are charged on orders confirmed before 1 March 2027." },
      { text: "4.4 You receive a monthly statement listing your confirmed orders and the fees owed. Pay it within 15 days, by bank transfer to Munshi’s Meezan Bank account." },
      { text: "4.5 If an order is cancelled after you confirmed it, the fee is removed only if Munshi agrees the cancellation wasn’t your fault, for example because the buyer refused delivery." },
      { text: "4.6 If a statement is unpaid after its due date, Munshi may pause new orders to your store until it is paid." },
      { text: "4.7 Munshi will give you at least 30 days’ notice on WhatsApp before changing its fees. A change never applies to orders confirmed before it takes effect." },
    ],
  },
  {
    title: "5. Keeping orders on Munshi Mart, buyer data and messages",
    blocks: [
      { text: "5.1 Buyers who find you through Munshi Mart or Munshi on WhatsApp must order through Munshi. You must not:" },
      {
        list: [
          "share or ask for phone numbers, emails, social media accounts or other contact details before an order is placed",
          "ask a buyer to cancel a Munshi order and buy from you directly instead",
          "use a buyer’s details from a Munshi order to sell to them outside Munshi",
        ],
      },
      { text: "5.2 Buyers’ questions and your answers are passed between you through Munshi. Munshi hides contact details in these messages and may keep the messages to keep users safe and to resolve disputes." },
      { text: "5.3 Munshi’s AI may answer buyers’ questions using your listings and store FAQ. Keep them accurate. When Munshi can’t answer, it sends the question to you." },
      { text: "5.4 Use buyers’ personal details only to deliver their orders and handle returns. Don’t share them, sell them, or send buyers marketing without their consent, and don’t keep them longer than you need to." },
      { text: "5.5 Breaking this section may lower your store’s ranking, or lead to suspension or removal, as section 6 describes." },
    ],
  },
  {
    title: "6. Your content, suspension and Munshi’s role",
    blocks: [
      { text: "6.1 Your content stays yours. You give Munshi permission to show your listings, photos, store name and logo on Munshi Mart, in Munshi’s WhatsApp search and groups, and in Munshi’s promotion of the marketplace, for as long as they are listed." },
      { text: "6.2 Munshi may remove a listing, lower a store’s ranking, pause new orders or suspend an account if a seller breaks these terms, receives repeated genuine buyer complaints, or acts fraudulently. Where possible, we will tell you why on WhatsApp first and give you a chance to fix it." },
      { text: `6.3 You can ask us to review a decision by emailing ${SUPPORT_EMAIL} within 14 days.` },
      { text: "6.4 You can close your store at any time. You must still complete or cancel open orders and pay fees already owed." },
      { text: "6.5 Munshi’s role. Munshi provides the marketplace and the assistant. The sale is between you and the buyer. Munshi is not the seller of your products and does not guarantee buyers’ payments or behaviour." },
      { text: "6.6 Munshi works to keep the service running and accurate, but it is provided as it is. Its AI can make mistakes, which is why nothing is published or confirmed without your approval. As far as the law allows, Munshi’s total liability to you is limited to the fees you paid in the 3 months before the claim." },
      { text: "6.7 Changes to these terms. Munshi may update these terms. We will tell you at least 15 days before important changes take effect, on WhatsApp and in your dashboard. If you keep selling after that, you accept the new terms." },
      { text: "6.8 Law. These terms are governed by the laws of Pakistan, and the courts decide any disputes." },
      { text: `6.9 Contact: ${SUPPORT_EMAIL}. Signed-in stores also find the seller support email in their seller dashboard.` },
    ],
  },
];
