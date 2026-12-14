import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validSignature } from "@/lib/paystack";
import { SENDING_NOTE, TRANSFER_PREFIX } from "@/lib/data/payouts";

// Paystack's transfer approval check (Paystack → Settings → Developers → Transfer approvals; set the approval URL to
// https://etivio.co/api/paystack/webhook/transfer-approval). Before sending any transfer, Paystack asks here: 200 sends
// it, 400 stops it. Only a payout an admin just pressed "Approve & send" on, for exactly that amount, is approved, so
// a leaked secret key can't move money out on its own. Lives under /api/paystack/webhook so the firewall lets it through.
type Item = { reference?: string; amount?: number };

export async function POST(request: NextRequest) {
  const raw = await request.text();
  const signature = request.headers.get("x-paystack-signature");
  if (signature && !validSignature(raw, signature)) return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  let body: (Item & { transfers?: Item[] }) | null = null;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const items: Item[] = body?.transfers ?? (body ? [body] : []);
  if (!items.length) return NextResponse.json({ error: "Nothing to approve" }, { status: 400 });

  const db = createAdminClient();
  for (const t of items) {
    if (!t.reference?.startsWith(TRANSFER_PREFIX) || typeof t.amount !== "number") return NextResponse.json({ error: "Unknown transfer" }, { status: 400 });
    const { data: payout } = await db.from("payouts").select("amount_minor, status, note").eq("reference", t.reference).maybeSingle();
    if (!payout || payout.status !== "pending" || payout.note !== SENDING_NOTE || payout.amount_minor !== t.amount) {
      return NextResponse.json({ error: "Not approved" }, { status: 400 });
    }
  }
  return NextResponse.json({ approved: true });
}
