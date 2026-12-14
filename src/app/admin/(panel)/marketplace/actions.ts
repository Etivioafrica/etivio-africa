"use server";
import { refresh } from "next/cache";
import { after } from "next/server";
import { emailProductDecision, emailProductReviewReply } from "@/lib/email/notify";
import { audit, requireAdmin } from "@/lib/admin";
import { canAccess } from "@/lib/roles";
import { getInstructorOptions } from "../courses/instructors";
import { handsToTutor } from "@/lib/data/content-owner";
import { saveProduct, type ProductInput } from "@/lib/data/products-admin";
import { deleteObject, keyFromUrl } from "@/lib/r2";
import { cancelPreorder, markRefundsSent } from "@/lib/data/preorder-refunds";
import { emailPreorderCancelled } from "@/lib/email/notify";

type Result = { ok?: string; error?: string; id?: string; slug?: string };

export async function adminSaveProduct(input: ProductInput): Promise<Result> {
  const { admin, db } = await requireAdmin(["marketplace", "content"]);
  // Content editors add and edit on the admin's behalf: what they save waits for approval, and a new product needs an owner.
  const contentEditor = !canAccess(admin.roles, "marketplace");
  let clean: ProductInput = input;
  if (input.id) clean = { ...clean, ownerId: undefined };
  else {
    if (input.ownerId && !(await getInstructorOptions(db)).some((o) => o.id === input.ownerId)) return { error: "Pick the owner from the list." };
    if (contentEditor && !input.ownerId) return { error: "Choose who owns this product." };
  }
  if (contentEditor && clean.intent === "publish") clean = { ...clean, intent: "submit" };
  // A tutor's product is handed over as a draft: the tutor publishes it themselves. Etivio-owned ones go to the admin for approval.
  if (contentEditor) {
    const owner = input.id ? (await db.from("products").select("creator_id").eq("id", input.id).maybeSingle()).data?.creator_id : input.ownerId;
    if (await handsToTutor(db, owner)) clean = { ...clean, intent: "draft" };
  }
  const res = await saveProduct({ id: admin.id, isAdmin: true, contentEditor }, clean);
  if (res.id) await audit(admin.id, input.id ? "product.update" : "product.create", { type: "product", id: res.id }, { title: input.title, intent: clean.intent, ...(contentEditor ? { by: "content_editor", owner: input.ownerId ?? null } : {}) });
  refresh();
  return res;
}

// Approve, request changes on, archive, or restore a product.
export async function setProductStatus(id: string, action: "approve" | "reject" | "archive" | "restore", note = ""): Promise<Result> {
  // Reviewers can approve or send back; archiving and restoring stay with marketplace admins.
  const { admin, db } = await requireAdmin(action === "approve" || action === "reject" ? ["marketplace", "review"] : "marketplace");
  const { data: p } = await db.from("products").select("status, published_at, creator_id").eq("id", id).maybeSingle();
  if (!p) return { error: "That product no longer exists." };
  if (action === "reject" && !note.trim()) return { error: "Tell the creator what to change." };
  const update =
    action === "approve"
      ? { status: "published" as const, review_note: null, ...(p.published_at ? {} : { published_at: new Date().toISOString() }) }
      : action === "reject"
        ? { status: "rejected" as const, review_note: note.trim().slice(0, 1000), featured: false }
        : action === "archive"
          ? { status: "archived" as const, featured: false }
          : { status: "draft" as const };
  await db.from("products").update(update).eq("id", id);
  await audit(admin.id, `product.${action}`, { type: "product", id }, note ? { note } : {});
  // Let the tutor know, unless the admin is reviewing their own product.
  if ((action === "approve" || action === "reject") && p.creator_id !== admin.id) after(() => emailProductDecision(id, action === "approve"));
  refresh();
  return { ok: { approve: "Approved and live.", reject: "Sent back to the creator.", archive: "Archived. Owners keep their downloads.", restore: "Moved back to drafts." }[action] };
}

// Show or hide a course on the marketplace (/explore). It stays published and reachable everywhere else.
export async function setCourseListed(id: string, listed: boolean): Promise<Result> {
  const { admin, db } = await requireAdmin("marketplace");
  const { error } = await db.from("courses").update({ marketplace_listed: listed }).eq("id", id);
  if (error) return { error: "Couldn't update that course. Try again." };
  await audit(admin.id, listed ? "course.list" : "course.unlist", { type: "course", id });
  refresh();
  return { ok: listed ? "Showing on the marketplace." : "Hidden from the marketplace." };
}

// Only products nobody owns can be deleted; owned ones are archived so buyers keep access.
export async function deleteProduct(id: string): Promise<Result> {
  const { admin, db } = await requireAdmin("marketplace");
  const { count } = await db.from("product_access").select("user_id", { count: "exact", head: true }).eq("product_id", id);
  if (count) return { error: "People own this product, so it can't be deleted. Archive it instead." };
  const [{ data: p }, { data: files }] = await Promise.all([db.from("products").select("title, cover_url, gallery").eq("id", id).maybeSingle(), db.from("product_files").select("file_key").eq("product_id", id)]);
  if (!p) return { error: "That product no longer exists." };
  await db.from("products").delete().eq("id", id);
  await Promise.all([...(files ?? []).map((f) => f.file_key), keyFromUrl(p.cover_url), ...p.gallery.map(keyFromUrl)].filter(Boolean).map((k) => deleteObject(k)));
  await audit(admin.id, "product.delete", { type: "product", id }, { title: p.title });
  refresh();
  return { ok: "Deleted." };
}

// Asks Paystack about a pending payment and grants access if it actually went through. A manual fallback for when
// a webhook didn't arrive.
export async function recheckPayment(reference: string): Promise<Result> {
  const { admin } = await requireAdmin("marketplace");
  const { verifyTransaction } = await import("@/lib/paystack");
  const { fulfillOrder } = await import("@/lib/data/checkout");
  // Each item's reference is the order's Paystack reference plus "-1", "-2"…; Paystack only knows the order's.
  const orderRef = reference.replace(/-\d+$/, "");
  const verified = await verifyTransaction(orderRef);
  if (!verified.status || !verified.data) return { error: verified.message || "Paystack couldn't find that payment." };
  const res = await fulfillOrder(verified.data);
  await audit(admin.id, "payment.recheck", { type: "payment", id: reference }, { result: res.ok ? "paid" : (res.reason ?? "not paid") });
  refresh();
  return res.ok ? { ok: "Paid. Access has been granted." } : { error: `Not paid: ${res.reason === "abandoned" ? "the buyer didn't finish checkout" : (res.reason ?? "unknown")}.` };
}

// Product reviews -------------------------------------------------------------------------

export async function approveProductReview(id: string, approved: boolean): Promise<Result> {
  const { admin, db } = await requireAdmin("marketplace");
  const { error } = await db.from("product_reviews").update({ approved }).eq("id", id);
  if (error) return { error: "Could not update the review." };
  await audit(admin.id, approved ? "review.approve" : "review.hide", { type: "product_review", id });
  refresh();
  return { ok: approved ? "Approved. It now shows on the product." : "Hidden." };
}

export async function replyToProductReview(id: string, reply: string): Promise<Result> {
  const { admin, db } = await requireAdmin("marketplace");
  const text = reply.trim().slice(0, 2000);
  const { error } = await db
    .from("product_reviews")
    .update(text ? { admin_reply: text, replied_at: new Date().toISOString(), approved: true } : { admin_reply: null, replied_at: null })
    .eq("id", id);
  if (error) return { error: "Could not save the reply." };
  await audit(admin.id, "review.reply", { type: "product_review", id });
  if (text) after(() => emailProductReviewReply(id));
  refresh();
  return { ok: text ? "Reply posted." : "Reply removed." };
}

export async function deleteProductReview(id: string): Promise<Result> {
  const { admin, db } = await requireAdmin("marketplace");
  await db.from("product_reviews").delete().eq("id", id);
  await audit(admin.id, "review.delete", { type: "product_review", id });
  refresh();
  return { ok: "Deleted." };
}

// Cancels a pre-order that can't be delivered: no new sales, every buyer refunded and told.
export async function cancelPreorderAction(id: string, reason: string): Promise<Result> {
  const { admin } = await requireAdmin("marketplace");
  const res = await cancelPreorder(admin.id, id, reason);
  if (res.error) return { error: res.error };
  await audit(admin.id, "product.preorder_cancel", { type: "product", id }, { reason: reason.trim().slice(0, 300), refunded: res.refunded ?? 0 });
  const buyers = res.buyers ?? [];
  after(async () => {
    for (const userId of buyers) await emailPreorderCancelled(userId, id, reason.trim().slice(0, 300)).catch(() => {});
  });
  refresh();
  return { ok: res.refunded ? `Cancelled. ${res.refunded} ${res.refunded === 1 ? "buyer was" : "buyers were"} refunded and told. Refund the card parts in Paystack from the list below.` : "Cancelled. Nobody had bought it yet." };
}

// The card refunds in Paystack are done: tick the list off.
export async function markPreorderRefundsSent(id: string): Promise<Result> {
  const { admin } = await requireAdmin("marketplace");
  const n = await markRefundsSent(id);
  await audit(admin.id, "product.preorder_refunds_sent", { type: "product", id }, { count: n });
  refresh();
  return { ok: n ? `Marked ${n} ${n === 1 ? "refund" : "refunds"} as sent.` : "Nothing was waiting." };
}
