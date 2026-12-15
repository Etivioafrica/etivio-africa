import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Thin Bachs client (international card payments in dollars). Plain fetch, no SDK. The key and webhook secret live
// in server settings only: BACHS_API_KEY (sk_sandbox_... or sk_live_...) and BACHS_WEBHOOK_SECRET.
const key = () => process.env.BACHS_API_KEY ?? "";
const base = () => (key().startsWith("sk_live_") ? "https://api.bachs.io" : "https://sandbox-api.bachs.io");
export const bachsReady = () => !!process.env.BACHS_API_KEY && !!process.env.BACHS_WEBHOOK_SECRET;

// Naira kobo to dollar cents at the admin-set rate (naira per dollar). Rounds up so a rounding gap never costs us.
export function usdCents(nairaMinor: number, nairaPerUsd: number): number {
  if (!(nairaPerUsd > 0) || !(nairaMinor > 0)) return 0;
  return Math.max(100, Math.ceil(nairaMinor / nairaPerUsd));
}
export const usdString = (cents: number) => (cents / 100).toFixed(2);

export async function createCheckoutSession(input: { reference: string; usdCentsAmount: number; email: string; name: string; successUrl: string; cancelUrl: string }) {
  try {
    const res = await fetch(`${base()}/v1/checkout-sessions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json", "Idempotency-Key": input.reference },
      body: JSON.stringify({
        pricing: { currency: "USD", amount: usdString(input.usdCentsAmount) },
        payment_method_types: ["USD_CARD"],
        reference: input.reference,
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        customer: { email: input.email, name: input.name },
        metadata: { reference: input.reference },
      }),
      cache: "no-store",
    });
    const j = (await res.json().catch(() => null)) as { checkout_id?: string; checkout_url?: string } | null;
    return res.ok && j?.checkout_url ? { id: j.checkout_id ?? "", url: j.checkout_url } : null;
  } catch {
    return null;
  }
}

const safeEq = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Checks X-Bachs-Signature-V2 ("t=<unix>,v1=<hex>[,v1=<hex>]", several v1 while a secret rotates) or the older
// timestamp + signature pair. HMAC-SHA256 over "<timestamp>.<raw body>"; anything over 5 minutes old is refused.
export function validBachsSignature(raw: string, headers: { v2: string | null; timestamp: string | null; signature: string | null }, secret = process.env.BACHS_WEBHOOK_SECRET ?? "", nowMs = Date.now()): boolean {
  if (!secret) return false;
  let ts = "";
  let sigs: string[] = [];
  if (headers.v2) {
    for (const part of headers.v2.split(",")) {
      const [k, v] = part.split("=");
      if (k?.trim() === "t") ts = (v ?? "").trim();
      else if (k?.trim() === "v1" && v) sigs.push(v.trim());
    }
  } else if (headers.timestamp && headers.signature) {
    ts = headers.timestamp.trim();
    sigs = [headers.signature.trim()];
  }
  const t = Number(ts);
  if (!ts || !Number.isFinite(t) || Math.abs(nowMs / 1000 - t) > 300 || !sigs.length) return false;
  const expected = createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex");
  return sigs.some((s) => safeEq(s, expected));
}
