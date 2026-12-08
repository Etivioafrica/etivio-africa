"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";
import { useCart, type CartItem } from "@/lib/cart";
import { PWYW_MAX_MINOR } from "@/lib/pricing";
import { formatPrice } from "@/lib/format";

// Buy buttons for paid courses and products: add to the cart and keep shopping, or buy now and go to checkout.
// Pay-what-you-want products also get an amount box; the server checks the amount again at checkout.
export function AddToCart({ item, payWhatYouWant }: { item: CartItem; payWhatYouWant?: { minMinor: number; suggestedMinor: number | null } }) {
  const cart = useCart();
  const router = useRouter();
  const inCart = cart.items.find((x) => x.type === item.type && x.id === item.id);
  const start = inCart?.amountMinor ?? payWhatYouWant?.suggestedMinor ?? payWhatYouWant?.minMinor ?? 0;
  const [text, setText] = useState(String(start / 100));

  // Whole-naira or kobo amounts, never below the minimum or above the ceiling.
  const typed = Math.round(Number(text.replace(/[,\s]/g, "")) * 100);
  const min = payWhatYouWant?.minMinor ?? 0;
  const valid = !payWhatYouWant || (Number.isFinite(typed) && typed >= min && typed <= PWYW_MAX_MINOR);
  const withAmount = (): CartItem => (payWhatYouWant ? { ...item, amountMinor: typed, priceMinor: typed } : item);

  const amountBox = payWhatYouWant && (
    <div className="et-field" style={{ marginBottom: 8 }}>
      <label htmlFor="pwyw-amount">Name your price (₦)</label>
      <input id="pwyw-amount" className="et-input" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, ""))} aria-invalid={!valid} />
      <small className={valid ? "et-muted" : "et-gb-error"}>{valid ? `Pay ${formatPrice(min, item.currency)} or more.` : `Enter an amount from ${formatPrice(min, item.currency)} to ${formatPrice(PWYW_MAX_MINOR, item.currency)}.`}</small>
    </div>
  );

  if (inCart)
    return (
      <div className="et-buy">
        {amountBox}
        {payWhatYouWant && typed !== inCart.amountMinor && (
          <button type="button" className="et-btn et-ud-cta et-ud-outline" disabled={!valid} onClick={() => cart.add(withAmount())}>
            Update amount
          </button>
        )}
        <Link href="/checkout" className="et-btn et-btn-primary et-ud-cta">
          Go to checkout
        </Link>
        <Link href="/cart" className="et-buy-note">
          <Check size={14} /> In your cart · View cart
        </Link>
      </div>
    );
  return (
    <div className="et-buy">
      {amountBox}
      <button type="button" className="et-btn et-btn-primary et-ud-cta" disabled={!valid} onClick={() => cart.add(withAmount())}>
        <ShoppingCart size={16} /> Add to cart
      </button>
      <button
        type="button"
        className="et-btn et-ud-cta et-ud-outline"
        disabled={!valid}
        onClick={() => {
          cart.add(withAmount());
          router.push("/checkout");
        }}
      >
        Buy now
      </button>
    </div>
  );
}
