"use server";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export type RewardState = { ok?: string; error?: string } | null;

const clean = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Saves where to send a reward. Only the seller's own reward, only while it hasn't been sent, and only rewards that
// are actually posted.
export async function saveRewardAddress(_prev: RewardState, fd: FormData): Promise<RewardState> {
  const user = await getCurrentUser();
  const milestone = Number(fd.get("milestone"));
  if (!Number.isInteger(milestone) || milestone < 1) return { error: "That reward wasn't found." };
  const name = clean(fd, "recipient_name", 120);
  const phone = clean(fd, "phone", 40);
  const address = clean(fd, "address", 400);
  const city = clean(fd, "city", 80);
  const state = clean(fd, "state", 80);
  const country = clean(fd, "country", 60);
  if (!name || !address || !city || !country) return { error: "Fill in your name, address, city and country." };
  if (!/^[+\d][\d\s()-]{5,}$/.test(phone)) return { error: "Enter a phone number the courier can call." };

  const db = createAdminClient();
  const { data, error } = await db
    .from("seller_rewards")
    .update({ recipient_name: name, phone, address, city, state: state || null, country, status: "ready" })
    .eq("user_id", user.id)
    .eq("milestone", milestone)
    .eq("ships", true)
    .in("status", ["earned", "ready"])
    .select("id");
  if (error) return { error: "We couldn't save that. Try again." };
  if (!data?.length) return { error: "This reward can't be changed any more." };
  refresh();
  return { ok: "Saved. We'll send it to this address." };
}
