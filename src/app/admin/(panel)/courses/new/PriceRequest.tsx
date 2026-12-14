"use client";
import { useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { requestPriceChange } from "@/app/(app)/teach/price-actions";

// The price step for authors on a live course: Etivio sets the price, the author can ask for a different one.
export function PriceRequest({ courseId, priceMinor, currency, pendingMinor }: { courseId: string; priceMinor: number; currency: string; pendingMinor: number | null }) {
  const [pending, setPending] = useState(pendingMinor);
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState("");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [busy, start] = useTransition();

  const submit = () =>
    start(async () => {
      const res = await requestPriceChange(courseId, price, reason);
      setMsg(res);
      if (res.ok) {
        setPending(res.requestedMinor ?? null);
        setOpen(false);
      }
    });

  return (
    <div className="et-price-lock">
      <div className="et-price-lock-head">
        <Lock size={16} />
        <span>
          <b>{priceMinor > 0 ? formatPrice(priceMinor, currency) : "Free"}</b>
          <small>Etivio sets the price of live courses. Ask for a change and the team will get back to you.</small>
        </span>
      </div>
      {pending !== null ? (
        <p className="et-price-lock-note">Your request to change it to {pending > 0 ? formatPrice(pending, currency) : "free"} is waiting for the Etivio team.</p>
      ) : open ? (
        <div className="et-price-lock-form">
          <div className="et-field">
            <label htmlFor="pr-price">New price (₦, 0 for free)</label>
            <input id="pr-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 20000" />
          </div>
          <div className="et-field">
            <label htmlFor="pr-reason">Why? (optional)</label>
            <textarea id="pr-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. I added two new modules." />
          </div>
          <div className="et-author-new-actions">
            <button type="button" className="et-btn et-btn-primary et-btn-sm" disabled={busy} onClick={submit}>
              {busy ? "Sending…" : "Send request"}
            </button>
            <button type="button" className="et-btn et-btn-ghost et-btn-sm" disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={() => setOpen(true)}>
          Request price change
        </button>
      )}
      {msg.error && <small className="et-author-new-err">{msg.error}</small>}
      {msg.ok && <small className="et-price-lock-ok">{msg.ok}</small>}
    </div>
  );
}
