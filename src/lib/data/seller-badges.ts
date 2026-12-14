import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { LADDER, milestoneAt } from "@/lib/seller-badges";

// Gives a seller any badge their sales have earned, and for each new one creates the reward (if it has one) and tells
// them. Only the call that actually earns a badge sends the notice, so repeat calls do nothing. Never throws: a
// problem here must not get in the way of a sale or a page.
export async function awardSellerBadges(userId: string): Promise<number[]> {
  try {
    const db = createAdminClient();
    const { data, error } = await db.rpc("award_seller_badges", { p_user: userId, p_ladder: LADDER });
    if (error) throw error;
    const fresh = ((data as number[] | null) ?? []).filter((m) => milestoneAt(m));
    for (const at of fresh) {
      const m = milestoneAt(at)!;
      if (m.reward) await db.from("seller_rewards").upsert({ user_id: userId, milestone: at, reward: m.reward.label, ships: m.reward.ships }, { onConflict: "user_id,milestone", ignoreDuplicates: true });
      await db.from("notifications").insert({
        user_id: userId,
        kind: "seller_badge",
        title: `You earned the ${m.name} badge`,
        body: m.reward ? `${m.blurb} Your reward: ${m.reward.label}.` : m.blurb,
        href: "/teach/earnings",
      });
    }
    return fresh;
  } catch (e) {
    console.error("[seller-badges]", e);
    return [];
  }
}

export type SellerProgress = {
  sales: number;
  earned: { at: number; earnedAt: string }[];
  rewards: { milestone: number; reward: string; ships: boolean; status: "earned" | "ready" | "shipped"; shippedAt: string | null }[];
};

export async function getSellerProgress(userId: string): Promise<SellerProgress> {
  const db = createAdminClient();
  const [{ data: sales }, { data: badges }, { data: rewards }] = await Promise.all([
    db.rpc("seller_sales", { p_user: userId }),
    db.from("seller_badges").select("milestone, earned_at").eq("user_id", userId).order("milestone"),
    db.from("seller_rewards").select("milestone, reward, ships, status, shipped_at").eq("user_id", userId).order("milestone"),
  ]);
  return {
    sales: Number(sales ?? 0),
    earned: (badges ?? []).map((b) => ({ at: b.milestone, earnedAt: b.earned_at })),
    rewards: (rewards ?? []).map((r) => ({ milestone: r.milestone, reward: r.reward, ships: r.ships, status: r.status as "earned" | "ready" | "shipped", shippedAt: r.shipped_at })),
  };
}

// Highest badge for each seller, for the tutors page.
export async function topBadges(userIds: string[]): Promise<Map<string, number>> {
  const best = new Map<string, number>();
  if (!userIds.length) return best;
  const { data } = await createAdminClient().from("seller_badges").select("user_id, milestone").in("user_id", userIds);
  for (const b of data ?? []) best.set(b.user_id, Math.max(best.get(b.user_id) ?? 0, b.milestone));
  return best;
}

// A person's own country, for Settings. (Profile columns are read through the server, so this uses the service role.)
export async function getCountry(userId: string): Promise<string> {
  const { data } = await createAdminClient().from("profiles").select("country").eq("id", userId).maybeSingle();
  return data?.country ?? "";
}

// Every milestone a seller has reached, for their public profile.
export async function earnedMilestones(userId: string): Promise<number[]> {
  const { data } = await createAdminClient().from("seller_badges").select("milestone").eq("user_id", userId).order("milestone");
  return (data ?? []).map((b) => b.milestone);
}
