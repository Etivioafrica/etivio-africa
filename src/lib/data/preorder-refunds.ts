import "server-only";
import { canCancelPreorder, splitRefund } from "@/lib/preorder";
import { createAdminClient } from "@/lib/supabase/admin";

// Cancelling a pre-order that can't be delivered, and keeping track of who still needs their money back.
//
// What happens: the product is archived (no new sales), every buyer's payment is marked refunded and their access
// removed, and the wallet part of each order goes straight back to that buyer's wallet. The card part is refunded in
// Paystack by an admin, as every refund is today, so each buyer is listed with the order reference and exact amount
// to refund. The admin marks the list done once that's finished.

export const PENDING_NOTE = "Pre-order cancelled. Card refund pending";
export const DONE_NOTE = "Pre-order cancelled. Card refund sent";

export type RefundRow = { paymentId: string; email: string; name: string; orderReference: string; amountMinor: number; walletMinor: number; cardMinor: number; done: boolean };
export type CancelResult = { error?: string; refunded?: number; buyers?: string[] };

export async function cancelPreorder(adminId: string, productId: string, reason: string): Promise<CancelResult> {
  const db = createAdminClient();
  const why = reason.trim().slice(0, 300);
  if (!why) return { error: "Say why it's being cancelled. Buyers are told." };
  const { data: p } = await db.from("products").select("id, kind, release_at, product_files(id)").eq("id", productId).maybeSingle();
  if (!p) return { error: "That product no longer exists." };
  const can = canCancelPreorder({ releaseAt: p.release_at, kind: p.kind, fileCount: p.product_files?.length ?? 0 });
  if (!can.ok) return { error: can.reason };

  // Stop new sales first, so nobody buys while the refunds run. Running this again picks up where it stopped.
  await db.from("products").update({ status: "archived", featured: false }).eq("id", productId);

  const { data: payments } = await db.from("payments").select("id, user_id, amount_minor, currency, order_id").eq("product_id", productId).eq("status", "success");
  const orderIds = [...new Set((payments ?? []).map((x) => x.order_id).filter((id): id is string => !!id))];
  const [{ data: orders }, { data: siblings }] = await Promise.all([
    orderIds.length ? db.from("orders").select("id, wallet_minor").in("id", orderIds) : Promise.resolve({ data: [] }),
    orderIds.length ? db.from("payments").select("order_id, amount_minor").in("order_id", orderIds) : Promise.resolve({ data: [] }),
  ]);
  const wallet = new Map((orders ?? []).map((o) => [o.id, o.wallet_minor]));
  const totals = new Map<string, number>();
  for (const s of siblings ?? []) if (s.order_id) totals.set(s.order_id, (totals.get(s.order_id) ?? 0) + s.amount_minor);

  const buyers = new Set<string>();
  let refunded = 0;
  for (const pay of payments ?? []) {
    const split = splitRefund(pay.amount_minor, pay.order_id ? (totals.get(pay.order_id) ?? pay.amount_minor) : pay.amount_minor, pay.order_id ? (wallet.get(pay.order_id) ?? 0) : 0);
    // Claimed first: only the run that flips the payment does the rest, so an overlapping run can't refund twice.
    const { data: claimed } = await db.from("payments").update({ status: "refunded", note: split.cardMinor > 0 ? PENDING_NOTE : DONE_NOTE }).eq("id", pay.id).eq("status", "success").select("id");
    if (!claimed?.length) continue;
    refunded++;
    if (pay.user_id) {
      await db.from("product_access").delete().eq("user_id", pay.user_id).eq("product_id", productId);
      if (split.walletMinor > 0) await db.from("wallet_transactions").insert({ user_id: pay.user_id, amount_minor: split.walletMinor, currency: pay.currency, kind: "adjustment", order_id: pay.order_id, note: "Pre-order cancelled, refunded to your wallet" });
      buyers.add(pay.user_id);
    }
  }
  if (buyers.size)
    await db.from("notifications").insert([...buyers].map((user_id) => ({ user_id, kind: "preorder_cancelled", title: "Your pre-order was cancelled", body: "You'll be refunded in full. Check your email for details.", href: "/learn/library" })));
  return { refunded, buyers: [...buyers] };
}

// Everyone owed money back from a cancelled pre-order, with what's left to refund in Paystack.
export async function preorderRefunds(productId: string): Promise<RefundRow[]> {
  const db = createAdminClient();
  const { data: payments } = await db.from("payments").select("id, user_id, amount_minor, order_id, note").eq("product_id", productId).eq("status", "refunded").like("note", "Pre-order cancelled%");
  if (!payments?.length) return [];
  const orderIds = [...new Set(payments.map((x) => x.order_id).filter((id): id is string => !!id))];
  const [{ data: orders }, { data: siblings }] = await Promise.all([
    orderIds.length ? db.from("orders").select("id, reference, email, first_name, last_name, wallet_minor").in("id", orderIds) : Promise.resolve({ data: [] }),
    orderIds.length ? db.from("payments").select("order_id, amount_minor").in("order_id", orderIds) : Promise.resolve({ data: [] }),
  ]);
  const order = new Map((orders ?? []).map((o) => [o.id, o]));
  const totals = new Map<string, number>();
  for (const s of siblings ?? []) if (s.order_id) totals.set(s.order_id, (totals.get(s.order_id) ?? 0) + s.amount_minor);
  return payments.map((x) => {
    const o = x.order_id ? order.get(x.order_id) : undefined;
    const split = splitRefund(x.amount_minor, x.order_id ? (totals.get(x.order_id) ?? x.amount_minor) : x.amount_minor, o?.wallet_minor ?? 0);
    return {
      paymentId: x.id,
      email: o?.email ?? "",
      name: o ? `${o.first_name} ${o.last_name}`.trim() : "",
      orderReference: o?.reference ?? "",
      amountMinor: x.amount_minor,
      walletMinor: split.walletMinor,
      cardMinor: split.cardMinor,
      done: x.note === DONE_NOTE,
    };
  });
}

// The admin has refunded the card parts in Paystack: tick the whole list off.
export async function markRefundsSent(productId: string): Promise<number> {
  const { data } = await createAdminClient().from("payments").update({ note: DONE_NOTE }).eq("product_id", productId).eq("status", "refunded").eq("note", PENDING_NOTE).select("id");
  return data?.length ?? 0;
}
