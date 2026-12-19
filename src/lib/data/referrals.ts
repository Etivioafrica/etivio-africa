import "server-only";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/email/site";
import { DEVICE_COOKIE, REF_COOKIE, cleanDeviceId, cleanRefCode } from "@/lib/referral";

// Referrals (migration 0060): everyone has an invite link; friends who sign up through it are linked to them, and
// both get wallet credit when the friend's first paid order clears (reward_referral, called from completeOrder).

export type ReferralTerms = { percent: number; capMinor: number; friendPercent: number; days: number; holdDays: number; tutorPercent: number; tutorDays: number };

export async function referralTerms(): Promise<ReferralTerms> {
  const { data } = await createAdminClient().from("platform_settings").select("referral_percent, referral_cap_minor, referral_friend_percent, referral_days, referral_hold_days, tutor_referral_percent, tutor_referral_days").maybeSingle();
  return {
    percent: Number(data?.referral_percent ?? 10),
    capMinor: data?.referral_cap_minor ?? 500000,
    friendPercent: Number(data?.referral_friend_percent ?? 5),
    days: data?.referral_days ?? 90,
    holdDays: data?.referral_hold_days ?? 7,
    tutorPercent: Number(data?.tutor_referral_percent ?? 5),
    tutorDays: data?.tutor_referral_days ?? 90,
  };
}

export const inviteUrl = (code: string) => `${siteUrl()}/r/${code}`;

// Links a just-made account to the invite code waiting in its cookie (Google sign-ups; email sign-ups are linked by
// the database from their metadata). Does nothing for older accounts or ones already linked.
export async function claimReferralFromCookie(userId: string) {
  const store = await cookies();
  const code = cleanRefCode(store.get(REF_COOKIE)?.value);
  if (!code) return;
  const { data: linked } = await createAdminClient().rpc("claim_referral", { p_user: userId, p_code: code });
  if (linked) store.delete(REF_COOKIE);
}

// Who invited this visitor, for the sign-up page.
export async function inviterFromCookie() {
  const code = cleanRefCode((await cookies()).get(REF_COOKIE)?.value);
  if (!code) return null;
  const { data } = await createAdminClient().from("profiles").select("full_name, avatar_url, username").eq("referral_code", code).is("deleted_at", null).maybeSingle();
  return data ? { code, name: data.full_name?.trim() || "A friend", avatarUrl: data.avatar_url, seed: data.username ?? code } : null;
}

export type InvitedFriend = { id: string; name: string; avatarUrl: string | null; seed: string; joinedAt: string; earnedMinor: number };

export async function myReferrals(userId: string) {
  const db = createAdminClient();
  const [{ data: me }, { data: friends }, { data: credits }] = await Promise.all([
    db.from("profiles").select("referral_code").eq("id", userId).single(),
    db.from("profiles").select("id, full_name, avatar_url, username, referred_at").eq("referred_by", userId).order("referred_at", { ascending: false }).limit(200),
    db.from("wallet_transactions").select("amount_minor, referral_friend_id").eq("user_id", userId).eq("kind", "referral"),
  ]);
  const earnedBy = new Map<string, number>();
  for (const c of credits ?? []) if (c.referral_friend_id && c.referral_friend_id !== userId) earnedBy.set(c.referral_friend_id, (earnedBy.get(c.referral_friend_id) ?? 0) + c.amount_minor);
  const list: InvitedFriend[] = (friends ?? []).map((f) => ({
    id: f.id,
    name: f.full_name?.trim() || "New member",
    avatarUrl: f.avatar_url,
    seed: f.username ?? f.id,
    joinedAt: f.referred_at ?? "",
    earnedMinor: earnedBy.get(f.id) ?? 0,
  }));
  return {
    code: me?.referral_code ?? "",
    friends: list,
    bought: list.filter((f) => f.earnedMinor > 0).length,
    earnedMinor: [...earnedBy.values()].reduce((n, v) => n + v, 0),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Migration 0093: clicks, devices and the reward ledger.

// Remembers that this account used this browser (sign-in, invite page). Best effort: never blocks the page.
export async function recordDevice(userId: string) {
  const device = cleanDeviceId((await cookies()).get(DEVICE_COOKIE)?.value);
  if (!device) return;
  await createAdminClient().from("referral_devices").upsert({ user_id: userId, device, last_seen: new Date().toISOString() }, { onConflict: "user_id,device" });
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|skype|embedly|vercel/i;

// One visit through an invite link. Bots, link previews and repeat clicks from a browser that already holds the code
// are not counted.
export async function recordClick(code: string, h: { ua: string | null; country: string | null; referer: string | null; device: string | null; heldCode: string | null }) {
  if (!h.ua || BOT.test(h.ua) || h.heldCode === code) return;
  const db = createAdminClient();
  const { data: inviter } = await db.from("profiles").select("id").eq("referral_code", code).is("deleted_at", null).maybeSingle();
  if (!inviter) return;
  let source: string | null = null;
  try {
    source = h.referer ? new URL(h.referer).hostname.replace(/^www\./, "").slice(0, 80) : null;
  } catch {}
  const country = h.country && /^[A-Z]{2}$/.test(h.country) ? h.country : null;
  await db.from("referral_clicks").insert({ inviter_id: inviter.id, device: cleanDeviceId(h.device), country, source });
}

export type RewardRow = { id: string; kind: string; amountMinor: number; clawedMinor: number; status: string; reason: string | null; releaseAt: string; paidAt: string | null; friendId: string; friendName: string; createdAt: string };

// The inviter's own funnel: clicks, friends who joined, friends who paid, credit paid and still on hold.
export async function myReferralStats(userId: string) {
  const db = createAdminClient();
  const [{ count: clicks }, { data: rewards }] = await Promise.all([
    db.from("referral_clicks").select("id", { count: "exact", head: true }).eq("inviter_id", userId),
    db.from("referral_rewards").select("id, kind, amount_minor, clawed_minor, status, release_at, paid_at, friend_id, created_at, friend:profiles!referral_rewards_friend_id_fkey(full_name)").eq("user_id", userId).neq("kind", "cashback").order("created_at", { ascending: false }).limit(200),
  ]);
  const rows = (rewards ?? []).map((r) => ({
    id: r.id,
    kind: r.kind,
    amountMinor: r.amount_minor,
    clawedMinor: r.clawed_minor,
    status: r.status,
    reason: null,
    releaseAt: r.release_at,
    paidAt: r.paid_at,
    friendId: r.friend_id,
    friendName: (r.friend as { full_name: string | null } | null)?.full_name?.trim() || "Your friend",
    createdAt: r.created_at,
  }));
  const live = rows.filter((r) => r.status !== "void");
  return {
    clicks: clicks ?? 0,
    pendingMinor: live.filter((r) => r.status === "pending").reduce((n, r) => n + r.amountMinor, 0),
    paidMinor: live.filter((r) => r.status === "paid").reduce((n, r) => n + r.amountMinor - r.clawedMinor, 0),
    tutorSales: live.filter((r) => r.kind === "tutor_sale").length,
    // Wallet credit for tutor sales (friend rewards are already counted from the wallet by myReferrals), and what
    // refunds took back.
    tutorPaidMinor: live.filter((r) => r.kind === "tutor_sale" && r.status === "paid").reduce((n, r) => n + r.amountMinor, 0),
    clawedMinor: live.reduce((n, r) => n + r.clawedMinor, 0),
    // Pending rewards show the friend as "paid" before the credit lands.
    paidFriends: new Set(live.filter((r) => r.kind === "purchase").map((r) => r.friendId)),
    rewards: live,
  };
}

const countBy = <T,>(rows: T[], key: (r: T) => string | null | undefined) => {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = key(r) || "Unknown";
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
};

// Admin > Referrals: the whole funnel over a period, by country, plus rewards the fraud checks stopped.
export async function referralFunnel(sinceIso: string) {
  const db = createAdminClient();
  const [{ data: clicks }, { data: signups }, { data: rewards }, { data: flagged }] = await Promise.all([
    db.from("referral_clicks").select("country").gte("created_at", sinceIso).limit(20000),
    db.from("profiles").select("id, signup_country").not("referred_by", "is", null).gte("referred_at", sinceIso).limit(20000),
    db.from("referral_rewards").select("kind, status, amount_minor, clawed_minor, friend_id, friend:profiles!referral_rewards_friend_id_fkey(signup_country)").gte("created_at", sinceIso).limit(20000),
    db
      .from("referral_rewards")
      .select("id, kind, amount_minor, void_reason, created_at, order_id, user:profiles!referral_rewards_user_id_fkey(full_name), friend:profiles!referral_rewards_friend_id_fkey(full_name)")
      .eq("status", "void")
      .not("void_reason", "in", '("Refunded","Order refunded or cancelled")')
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  type R = { kind: string; status: string; amount_minor: number; clawed_minor: number; friend_id: string; friend: { signup_country: string | null } | null };
  const rw = (rewards ?? []) as R[];
  const live = rw.filter((r) => r.status !== "void");
  const paidFriends = live.filter((r) => r.kind === "purchase");
  const sum = (rows: R[]) => rows.reduce((n, r) => n + r.amount_minor - r.clawed_minor, 0);

  const byClicks = countBy(clicks ?? [], (c) => c.country);
  const bySignups = countBy(signups ?? [], (p) => p.signup_country);
  const byPaid = countBy(paidFriends, (r) => r.friend?.signup_country);
  const countries = [...new Set([...byClicks.keys(), ...bySignups.keys(), ...byPaid.keys()])]
    .map((c) => ({ country: c, clicks: byClicks.get(c) ?? 0, signups: bySignups.get(c) ?? 0, paid: byPaid.get(c) ?? 0 }))
    .sort((a, b) => b.signups - a.signups || b.clicks - a.clicks)
    .slice(0, 30);

  return {
    clicks: clicks?.length ?? 0,
    signups: signups?.length ?? 0,
    paid: paidFriends.length,
    tutorSales: live.filter((r) => r.kind === "tutor_sale").length,
    paidMinor: sum(live.filter((r) => r.status === "paid")),
    pendingMinor: sum(live.filter((r) => r.status === "pending")),
    stopped: rw.filter((r) => r.status === "void").length,
    countries,
    flagged: (flagged ?? []).map((f) => ({
      id: f.id,
      kind: f.kind,
      amountMinor: f.amount_minor,
      reason: f.void_reason ?? "",
      createdAt: f.created_at,
      inviter: (f.user as { full_name: string | null } | null)?.full_name || "Member",
      friend: (f.friend as { full_name: string | null } | null)?.full_name || "Member",
    })),
  };
}
