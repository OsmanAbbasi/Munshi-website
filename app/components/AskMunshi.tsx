"use client";
// Questions go through Munshi: buyers never get a
// seller's number. This opens WhatsApp with Munshi's own number and the product or
// store link filled in. Munshi also relays questions to the store from the product page
// (AskQuestion) and from "ask about M1" on WhatsApp.
import { WHATSAPP_NUMBER } from "../../lib/brand";
import { useCart } from "../context/CartContext";
import Icon from "./Icon";

type Props = {
  product?: { id: string; product_name: string };
  store?: { id: string; store_name: string };
};

export function askMunshiText(origin: string, { product, store }: Props): string {
  if (product) return `Assalam o Alaikum Munshi! I'd like to know more about ${product.product_name} on Munshi Mart.\n${new URL(`/products/${encodeURIComponent(product.id)}`, origin).href}`;
  if (store) return `Assalam o Alaikum Munshi! I'm looking at ${store.store_name} on Munshi Mart and have a question.\n${new URL(`/seller/${encodeURIComponent(store.id)}`, origin).href}`;
  return "Assalam o Alaikum Munshi!";
}

export default function AskMunshi(props: Props) {
  const { hydrated } = useCart();
  const href = hydrated
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(askMunshiText(window.location.origin, props))}`
    : undefined;
  return (
    <div className="seller-chat">
      <a className="btn btn-primary" data-ask-munshi href={href} aria-disabled={!hydrated} target="_blank" rel="noreferrer">
        <Icon name="chat" /> {props.product ? "Ask Munshi about this" : "Ask Munshi about this store"}
      </a>
      <p className="contact-unavailable">Questions and orders go through Munshi on WhatsApp.</p>
    </div>
  );
}
