import { NextResponse, type NextRequest } from "next/server";
import { validBachsSignature } from "@/lib/bachs";
import { bachsReferenceFor, fulfillBachsPayment } from "@/lib/data/checkout";

// Bachs tells us a dollar card payment went through. The signature (HMAC over timestamp + raw body) is the proof;
// delivery is at least once and fulfilment only acts once, so repeats are harmless.
export async function POST(request: NextRequest) {
  const raw = await request.text();
  const ok = validBachsSignature(raw, {
    v2: request.headers.get("x-bachs-signature-v2"),
    timestamp: request.headers.get("x-bachs-timestamp"),
    signature: request.headers.get("x-bachs-signature"),
  });
  if (!ok) return NextResponse.json({ error: "bad signature" }, { status: 401 });

  let event: { type?: string; data?: Record<string, unknown> } = {};
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad body" }, { status: 400 });
  }
  if (event.type !== "collection.succeeded") return NextResponse.json({ received: true });

  const d = event.data ?? {};
  const meta = (d.metadata ?? {}) as Record<string, unknown>;
  let reference = String(d.reference ?? meta.reference ?? "");
  // If the payload doesn't carry our reference, find the order by the checkout id we stored.
  if (!/^ET[A-Z0-9]{8,40}$/.test(reference)) reference = (await bachsReferenceFor(String(d.checkout_id ?? d.checkout_session_id ?? ""))) ?? "";
  if (!/^ET[A-Z0-9]{8,40}$/.test(reference)) return NextResponse.json({ received: true });
  const amount = Number(d.amount);
  const res = await fulfillBachsPayment(reference, {
    usdCents: Number.isFinite(amount) ? Math.round(amount * 100) : null,
    currency: typeof d.currency === "string" ? d.currency : null,
  });
  // A real problem (database trouble) returns 500 so Bachs retries; a mismatch is final.
  return NextResponse.json({ received: true, ok: res.ok }, { status: res.ok || res.reason === "amount mismatch" || res.reason === "unknown reference" ? 200 : 500 });
}
