"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { audit, requireAdmin } from "@/lib/admin";
import { readCouponForm } from "@/lib/data/coupon-form";
import type { FormState } from "@/app/(app)/teach/actions";

// Create (no id) or update a coupon from the coupon form.
export async function saveCoupon(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("coupons");
  const id = String(fd.get("id") ?? "").trim().slice(0, 40);
  const parsed = readCouponForm(fd);
  if ("error" in parsed) return parsed;
  const row = parsed.row;
  const { code, kind, value } = row;
  const res = id ? await db.from("coupons").update(row).eq("id", id).select("id").single() : await db.from("coupons").insert({ ...row, created_by: admin.id }).select("id").single();
  if (res.error) return { error: res.error.code === "23505" ? `There's already a coupon called ${code}.` : "Couldn't save the coupon." };
  await audit(admin.id, id ? "coupon.update" : "coupon.create", { type: "coupon", id: res.data.id }, { code, kind, value });
  if (!id) redirect(`/admin/coupons/${res.data.id}?created=1`);
  refresh();
  return { ok: "Coupon saved." };
}

export async function setCouponActive(id: string, active: boolean) {
  const { admin, db } = await requireAdmin("coupons");
  await db.from("coupons").update({ active, updated_at: new Date().toISOString() }).eq("id", id);
  await audit(admin.id, active ? "coupon.on" : "coupon.off", { type: "coupon", id });
  refresh();
}

// Coupons nobody has used can be deleted. Used ones stay (orders point at them) and are switched off instead.
export async function deleteCoupon(id: string): Promise<{ error?: string }> {
  const { admin, db } = await requireAdmin("coupons");
  const { count } = await db.from("coupon_redemptions").select("id", { count: "exact", head: true }).eq("coupon_id", id);
  if (count) return { error: "This coupon has been used, so it stays for your records. Switch it off instead." };
  const { error } = await db.from("coupons").delete().eq("id", id);
  if (error) return { error: "Couldn't delete the coupon." };
  await audit(admin.id, "coupon.delete", { type: "coupon", id });
  redirect("/admin/coupons");
}
