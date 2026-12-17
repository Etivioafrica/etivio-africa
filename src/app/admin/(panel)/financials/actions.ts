"use server";
import { refresh } from "next/cache";
import { after } from "next/server";
import { emailPayoutPaid } from "@/lib/email/notify";
import { createTransferRecipient, initiateTransfer, paystackReady } from "@/lib/paystack";
import { SENDING_NOTE, TRANSFER_PREFIX, payoutDestination, settlePayoutTransfer } from "@/lib/data/payouts";
import { renewAccess } from "@/lib/data/access";
import { audit, requireAdmin } from "@/lib/admin";
import { nairaToMinor } from "@/lib/format";
import type { FormState } from "@/app/(app)/teach/actions";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

// Manual / offline payment (bank transfer etc.): records the sale with the current split and enrolls the buyer.
export async function recordPayment(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("financials");
  const email = str(fd, "email").toLowerCase();
  const courseId = str(fd, "course_id");
  if (!email || !courseId) return { error: "Enter the buyer's email and pick a course." };

  const { data: matches } = await db.rpc("admin_list_users", { p_search: email, p_limit: 5 });
  const buyer = (matches ?? []).find((u) => u.email.toLowerCase() === email);
  if (!buyer) return { error: "No Etivio account uses that email." };

  const [{ data: course }, { data: settings }] = await Promise.all([
    db.from("courses").select("id, title, instructor_id, price_minor, currency").eq("id", courseId).single(),
    db.from("platform_settings").select("commission_percent").single(),
  ]);
  if (!course) return { error: "Course not found." };
  const amount = str(fd, "amount") ? nairaToMinor(str(fd, "amount")) : course.price_minor;
  if (amount <= 0) return { error: "Enter an amount above zero." };
  const fee = Math.round((amount * Number(settings?.commission_percent ?? 20)) / 100);

  const reference = str(fd, "reference") || `MAN-${Date.now().toString(36).toUpperCase()}`;
  const { error } = await db.from("payments").insert({
    user_id: buyer.id,
    course_id: course.id,
    instructor_id: course.instructor_id,
    amount_minor: amount,
    currency: course.currency,
    platform_fee_minor: fee,
    instructor_share_minor: amount - fee,
    provider: "manual",
    reference,
    status: "success",
    note: str(fd, "note") || null,
    paid_at: new Date().toISOString(),
  });
  if (error) return { error: error.code === "23505" ? "That reference is already used." : "Could not record the payment." };
  await db.from("enrollments").upsert({ user_id: buyer.id, course_id: course.id }, { onConflict: "user_id,course_id", ignoreDuplicates: true });
  await renewAccess(buyer.id, [course.id]);
  await audit(admin.id, "payment.manual", { type: "payment", id: reference }, { amount, course_id: course.id, user_id: buyer.id });
  refresh();
  return { ok: `Recorded ${reference} and enrolled ${buyer.full_name || email}.` };
}

export async function refundPayment(fd: FormData) {
  const { admin, db } = await requireAdmin("financials");
  const id = str(fd, "id");
  const { data: p } = await db.from("payments").select("user_id, course_id, product_id, status").eq("id", id).single();
  if (!p || p.status !== "success") return;
  await db.from("payments").update({ status: "refunded" }).eq("id", id);
  if (fd.get("revoke") === "on" && p.user_id && p.course_id) {
    await db.from("enrollments").delete().eq("user_id", p.user_id).eq("course_id", p.course_id);
  }
  // A refunded product is taken back too, so the buyer can't keep the files. The seller's earning drops out of
  // their balance because only successful payments count.
  if (fd.get("revoke") === "on" && p.user_id && p.product_id) {
    await db.from("product_access").delete().eq("user_id", p.user_id).eq("product_id", p.product_id);
  }
  await audit(admin.id, "payment.refund", { type: "payment", id });
  refresh();
}

export async function createPayout(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("financials");
  const instructorId = str(fd, "instructor_id");
  const amount = nairaToMinor(str(fd, "amount"));
  if (!instructorId || amount <= 0) return { error: "Enter an amount above zero." };
  const markPaid = fd.get("paid") === "on";
  const { data: payout, error } = await db.from("payouts").insert({
    instructor_id: instructorId,
    amount_minor: amount,
    reference: str(fd, "reference") || null,
    note: str(fd, "note") || null,
    status: markPaid ? "paid" : "pending",
    paid_at: markPaid ? new Date().toISOString() : null,
    created_by: admin.id,
    ...(markPaid ? { approved_by: admin.id, approved_at: new Date().toISOString(), method: "manual", paid_to: await payoutDestination(instructorId) } : {}),
  }).select("id").single();
  if (error || !payout) return { error: "Could not record the payout." };
  if (markPaid) after(() => emailPayoutPaid(payout.id));
  await audit(admin.id, "payout.create", { type: "instructor", id: instructorId }, { amount, paid: markPaid });
  refresh();
  return { ok: markPaid ? "Payout recorded as paid." : "Payout scheduled." };
}

export async function setPayoutStatus(fd: FormData) {
  const { admin, db } = await requireAdmin("financials");
  const id = str(fd, "id");
  const status = str(fd, "status") === "paid" ? "paid" : "cancelled";
  const reference = str(fd, "reference").slice(0, 80);
  // While Paystack is sending it, the transfer decides: paying by hand or cancelling could pay twice or lose track.
  const { data: current } = await db.from("payouts").select("note, instructor_id, bank_details").eq("id", id).maybeSingle();
  if (!current || current.note === SENDING_NOTE) return;
  const now = new Date().toISOString();
  const paidFields =
    status === "paid"
      ? { approved_by: admin.id, approved_at: now, method: "manual", paid_to: await payoutDestination(current.instructor_id, current.bank_details), failed_at: null, failure_reason: null, ...(reference ? { reference } : {}) }
      : {};
  const { data: changed } = await db
    .from("payouts")
    .update({ status, paid_at: status === "paid" ? now : null, ...paidFields })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  if (status === "paid" && changed?.length) after(() => emailPayoutPaid(id));
  await audit(admin.id, `payout.${status}`, { type: "payout", id });
  refresh();
}

// Approve & send: Paystack transfers the payout to the tutor's saved bank account. The payout stays "pending" with a
// note while Paystack processes it; the webhook (or a success reply here) marks it paid and emails the tutor.
export async function sendPayout(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("financials");
  if (!paystackReady()) return { error: "Paystack isn't set up on this server." };
  const id = str(fd, "id");
  const { data: payout } = await db.from("payouts").select("id, instructor_id, amount_minor, status, reference, note").eq("id", id).maybeSingle();
  if (!payout || payout.status !== "pending") return { error: "This payout is no longer waiting." };
  // Never start a second transfer while one may still be on its way.
  if (payout.reference?.startsWith(TRANSFER_PREFIX) && payout.note === SENDING_NOTE) {
    await settlePayoutTransfer(payout.reference);
    return { error: "Paystack is already sending this payout. Refresh in a minute." };
  }
  const { data: account } = await db.from("payout_accounts").select("account_name, account_number, bank_name, bank_code, verified_at").eq("user_id", payout.instructor_id).maybeSingle();
  if (!account?.account_number || !account.bank_code) return { error: "This tutor hasn't added a bank account." };
  if (!account.verified_at) return { error: "This tutor's bank account isn't verified yet." };

  const recipient = await createTransferRecipient({ name: account.account_name, accountNumber: account.account_number, bankCode: account.bank_code });
  if (!recipient.status || !recipient.data) return { error: `Paystack: ${recipient.message}` };
  const reference = `${TRANSFER_PREFIX}${payout.id.replaceAll("-", "")}_${Date.now().toString(36)}`;
  // Saved before sending, so the webhook can find the payout even if it arrives before Paystack's reply here.
  await db
    .from("payouts")
    .update({
      reference,
      note: SENDING_NOTE,
      approved_by: admin.id,
      approved_at: new Date().toISOString(),
      method: "paystack",
      paid_to: `${account.account_name} · ${account.bank_name} · ••••${account.account_number.slice(-4)}`.slice(0, 200),
      failed_at: null,
      failure_reason: null,
    })
    .eq("id", payout.id)
    .eq("status", "pending");
  const transfer = await initiateTransfer({ amountMinor: payout.amount_minor, recipient: recipient.data.recipient_code, reference, reason: "Etivio payout" });
  if (!transfer.status || !transfer.data) {
    const reason = `Paystack didn't send: ${transfer.message}`.slice(0, 500);
    await db.from("payouts").update({ note: reason, failed_at: new Date().toISOString(), failure_reason: reason }).eq("id", payout.id).eq("status", "pending");
    refresh();
    return { error: `Paystack: ${transfer.message}` };
  }
  await audit(admin.id, "payout.send", { type: "payout", id: payout.id }, { reference, status: transfer.data.status });
  if (transfer.data.status === "otp") {
    refresh();
    return { error: "Paystack is asking for an OTP. Turn off transfer confirmation in Paystack → Settings → Preferences, or approve it in the Paystack dashboard." };
  }
  if (transfer.data.status === "success") await settlePayoutTransfer(reference);
  refresh();
  return { ok: transfer.data.status === "success" ? "Sent. The tutor has been emailed." : "Paystack is sending it. It's marked paid when the bank confirms." };
}
