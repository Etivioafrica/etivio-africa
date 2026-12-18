"use client";
import { useEffect } from "react";

// Sends one Meta Pixel Purchase for a paid order. The order reference is the event id, and the browser remembers it,
// so reloading the receipt page never counts the same sale twice.
export function PixelPurchase({ reference, value, currency }: { reference: string; value: number; currency: string }) {
  useEffect(() => {
    const key = `et-px-${reference}`;
    if (localStorage.getItem(key)) return;
    let tries = 0;
    const send = () => {
      if (window.fbq) {
        window.fbq("track", "Purchase", { value, currency }, { eventID: reference });
        localStorage.setItem(key, "1");
      } else if (tries++ < 20) setTimeout(send, 500);
    };
    send();
  }, [reference, value, currency]);
  return null;
}
