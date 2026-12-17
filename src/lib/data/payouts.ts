import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailPayoutPaid } from "@/lib/email/notify";
import { verifyTransfer } from "@/lib/paystack";

// Paystack transfer references for payouts start with this; the payout keeps the reference until Paystack settles it.
export const TRANSFER_PREFIX = "etvpo_";
export const SENDING_NOTE = "Sending through Paystack";

// Settles a payout from Paystack's own record of the transfer (never the webhook payload alone): paid on success,
// back to waiting with a note on failure or reversal, so an admin can retry or pay by hand.
export async function settlePayoutTransfer(reference: string) {
  if (!reference.startsWith(TRANSFER_PREFIX)) return;
  const db = createAdminClient();
  const { data: payout } = await db.from("payouts").select("id, status").eq("reference", reference).maybeSingle();
  if (!payout || payout.status !== "pending") return;
  const res = await verifyTransfer(reference);
  const status = res.data?.status;
  if (status === "success") {
    const { data: changed } = await db
      .from("payouts")
      .update({ status: "paid", paid_at: new Date().toISOString(), note: `Sent through Paystack (${res.data!.transfer_code})` })
      .eq("id", payout.id)
      .eq("status", "pending")
      .select("id");
    if (changed?.length) await emailPayoutPaid(payout.id);
  } else if (status === "failed" || status === "reversed" || status === "abandoned") {
    const reason = `Paystack transfer ${status}. Try again or pay by hand.`;
    await db.from("payouts").update({ note: reason, failed_at: new Date().toISOString(), failure_reason: reason }).eq("id", payout.id).eq("status", "pending");
  }
}

// Where a payout's money goes, copied onto the payout when it is approved, so a later bank change can't rewrite history.
export async function payoutDestination(instructorId: string, bankDetails?: string | null) {
  if (bankDetails) return bankDetails.slice(0, 200);
  const { data: a } = await createAdminClient().from("payout_accounts").select("account_name, bank_name, account_number").eq("user_id", instructorId).maybeSingle();
  return a?.account_number ? `${a.account_name} · ${a.bank_name} · ••••${a.account_number.slice(-4)}`.slice(0, 200) : null;
}
