// Every order not paid through Munshi Protected, at checkout
// and on the order page. The same words go on WhatsApp (shared/payments.js DIRECT_PAYMENT_NOTICE).
export const DIRECT_PAYMENT_TEXT =
  "You're paying this seller directly. Munshi records your order and helps resolve disputes, but can't refund payments made directly to the seller.";

export default function DirectPaymentNotice() {
  return (
    <p className="direct-payment-notice" role="note">
      {DIRECT_PAYMENT_TEXT}
    </p>
  );
}
