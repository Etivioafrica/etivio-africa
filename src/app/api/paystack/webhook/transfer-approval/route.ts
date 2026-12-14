import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validSignature, verifyTransfer } from "@/lib/paystack";
import { SENDING_NOTE, TRANSFER_PREFIX } from "@/lib/data/payouts";

// Paystack's transfer approval check (Paystack → Settings → Developers → Transfer approvals; approval URL
// https://etivio.co/api/paystack/webhook/transfer-approval). Before sending a transfer, Paystack asks here: 200 sends
// it, 400 stops it. Only a payout an admin just pressed "Approve & send" on is approved, so a leaked secret key can't
// move money on its own. Lives under /api/paystack/webhook so the firewall lets it through.
//
// The request's shape isn't relied on: every Etivio payout reference (etvpo_…) and transfer code (TRF_…) in it is
// collected, and the amount is read from Paystack's own record of the transfer, not from the request.
function collect(value: unknown, refs: Set<string>, codes: Set<string>) {
  if (typeof value === "string") {
    if (value.startsWith(TRANSFER_PREFIX)) refs.add(value);
    else if (/^TRF_[a-z0-9]+$/i.test(value)) codes.add(value);
  } else if (Array.isArray(value)) value.forEach((v) => collect(v, refs, codes));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collect(v, refs, codes));
}

export async function POST(request: NextRequest) {
  const raw = await request.text();
  const signature = request.headers.get("x-paystack-signature");
  console.log("[transfer-approval] request", { signed: !!signature, body: raw.slice(0, 2000) });
  if (signature && !validSignature(raw, signature)) return deny("bad signature");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return deny("not JSON");
  }
  const refs = new Set<string>();
  const codes = new Set<string>();
  collect(body, refs, codes);
  // Only a transfer code: ask Paystack which reference it belongs to.
  if (!refs.size)
    for (const code of codes) {
      const t = await verifyTransfer(code);
      if (t.data?.reference) refs.add(t.data.reference);
    }
  if (!refs.size) return deny("no Etivio payout reference");

  const db = createAdminClient();
  for (const reference of refs) {
    const [{ data: payout }, transfer] = await Promise.all([
      db.from("payouts").select("amount_minor, status, note").eq("reference", reference).maybeSingle(),
      verifyTransfer(reference),
    ]);
    if (!payout || payout.status !== "pending" || payout.note !== SENDING_NOTE) return deny(`payout not waiting to send (${reference})`);
    if (transfer.data && transfer.data.amount !== payout.amount_minor) return deny(`amount mismatch (${reference})`);
  }
  console.log("[transfer-approval] approved", [...refs]);
  return NextResponse.json({ approved: true });
}

function deny(why: string) {
  console.log("[transfer-approval] denied:", why);
  return NextResponse.json({ error: why }, { status: 400 });
}
