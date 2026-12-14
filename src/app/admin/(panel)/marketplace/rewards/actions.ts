"use server";
import { refresh } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin";

// Marks a reward as sent (or, for rewards that aren't posted, as done) and tells the seller.
export async function markRewardSent(fd: FormData) {
  const { admin, db } = await requireAdmin("marketplace");
  const id = String(fd.get("id") ?? "");
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  if (!id) return;
  const { data: reward } = await db
    .from("seller_rewards")
    .update({ status: "shipped", shipped_at: new Date().toISOString(), note: note || null })
    // A posted reward needs an address first; the others can be marked done straight away.
    .eq("id", id)
    .neq("status", "shipped")
    .or("ships.eq.false,status.eq.ready")
    .select("user_id, reward")
    .maybeSingle();
  if (!reward) return;
  await db.from("notifications").insert({ user_id: reward.user_id, kind: "seller_reward", title: "Your reward is on its way", body: `${reward.reward}${note ? `. ${note}` : ""}`.slice(0, 200), href: "/teach/earnings" });
  await audit(admin.id, "seller_reward.sent", { type: "seller_reward", id }, { reward: reward.reward });
  refresh();
}
