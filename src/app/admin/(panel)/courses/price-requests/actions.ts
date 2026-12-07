"use server";
import { after } from "next/server";
import { refresh } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin";
import { emailPriceDecision } from "@/lib/email/notify";
import { formatPrice } from "@/lib/format";

// Approving sets the course to the requested price straight away (future sales only); either way the author hears back.
export async function decidePriceRequest(fd: FormData) {
  const { admin, db } = await requireAdmin("courses");
  const id = String(fd.get("id") ?? "");
  const approve = fd.get("decision") === "approve";
  const note = String(fd.get("note") ?? "").trim().slice(0, 1000) || null;

  const { data: req } = await db.from("course_price_requests").select("id, course_id, requested_by, requested_minor, status, course:courses(title, slug, currency, group_buy_enabled)").eq("id", id).maybeSingle();
  if (!req || req.status !== "pending") return;

  if (approve) {
    const free = req.requested_minor === 0;
    const { error } = await db
      .from("courses")
      .update({ price_minor: req.requested_minor, ...(free && req.course?.group_buy_enabled ? { group_buy_enabled: false } : {}) })
      .eq("id", req.course_id);
    if (error) return;
  }
  // Only the call that flips it from pending carries on, so a double click can't decide twice.
  const { data: done } = await db
    .from("course_price_requests")
    .update({ status: approve ? "approved" : "declined", decision_note: note, decided_by: admin.id, decided_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (!done) return;

  await audit(admin.id, approve ? "course.price_approved" : "course.price_declined", { type: "course", id: req.course_id }, { requested_minor: req.requested_minor });
  const title = req.course?.title ?? "Your course";
  const price = formatPrice(req.requested_minor, req.course?.currency ?? "NGN");
  after(async () => {
    await db.from("notifications").insert({
      user_id: req.requested_by,
      kind: "price_request",
      title: approve ? "New price approved" : "Price change not approved",
      body: (approve ? `${title} now sells for ${price}.` : `${title} keeps its current price.`).slice(0, 200),
      href: `/teach/courses/${req.course_id}`,
    });
    await emailPriceDecision(id);
  });
  refresh();
}
