"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canTeach } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { readCouponForm } from "@/lib/data/coupon-form";
import type { FormState } from "../actions";

// A tutor's own coupons (Teach › Coupons). Every coupon saved here carries the tutor as owner_id, and checkout only
// lets an owned coupon take money off that owner's items, so a tutor can never discount anyone else's work. The
// discount comes out of the sale before it's split, the same as with Etivio's own coupons.

async function tutor() {
  const user = await getCurrentUser();
  if (!canTeach(user.roles)) redirect("/teach");
  return user;
}

export async function saveTutorCoupon(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await tutor();
  const db = createAdminClient();
  const id = String(fd.get("id") ?? "").trim().slice(0, 40);
  const parsed = readCouponForm(fd);
  if ("error" in parsed) return parsed;
  const row = parsed.row;

  // Chosen items must all be this tutor's own.
  if (row.applies_to === "selected") {
    const [{ data: courses }, { data: products }] = await Promise.all([
      row.course_ids.length ? db.from("courses").select("id").in("id", row.course_ids).eq("instructor_id", user.id) : Promise.resolve({ data: [] }),
      row.product_ids.length ? db.from("products").select("id").in("id", row.product_ids).eq("creator_id", user.id) : Promise.resolve({ data: [] }),
    ]);
    if ((courses ?? []).length !== row.course_ids.length || (products ?? []).length !== row.product_ids.length) return { error: "You can only add your own courses and products to a coupon." };
  }

  if (id) {
    const { data: mine } = await db.from("coupons").select("id").eq("id", id).eq("owner_id", user.id).maybeSingle();
    if (!mine) return { error: "That coupon wasn't found." };
  }
  const res = id
    ? await db.from("coupons").update(row).eq("id", id).eq("owner_id", user.id).select("id").single()
    : await db.from("coupons").insert({ ...row, owner_id: user.id, created_by: user.id }).select("id").single();
  if (res.error) return { error: res.error.code === "23505" ? `The code ${row.code} is already taken on Etivio. Try another.` : "Couldn't save the coupon." };
  if (!id) redirect(`/teach/coupons/${res.data.id}?created=1`);
  refresh();
  return { ok: "Coupon saved." };
}

export async function setTutorCouponActive(id: string, active: boolean) {
  const user = await tutor();
  await createAdminClient().from("coupons").update({ active, updated_at: new Date().toISOString() }).eq("id", id).eq("owner_id", user.id);
  refresh();
}

// Unused coupons can be deleted. Used ones stay (orders point at them) and are switched off instead.
export async function deleteTutorCoupon(id: string): Promise<{ error?: string }> {
  const user = await tutor();
  const db = createAdminClient();
  const { data: mine } = await db.from("coupons").select("id").eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (!mine) return { error: "That coupon wasn't found." };
  const { count } = await db.from("coupon_redemptions").select("id", { count: "exact", head: true }).eq("coupon_id", id);
  if (count) return { error: "This coupon has been used, so it stays for your records. Switch it off instead." };
  const { error } = await db.from("coupons").delete().eq("id", id).eq("owner_id", user.id);
  if (error) return { error: "Couldn't delete the coupon." };
  redirect("/teach/coupons");
}
