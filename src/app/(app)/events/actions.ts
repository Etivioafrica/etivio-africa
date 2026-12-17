"use server";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { featureOn } from "@/lib/data/features";
import { createAdminClient } from "@/lib/supabase/admin";

// "I'm going" / "Not going". Full events can't take more people; cancelled or past events can't be joined.
export async function toggleGoing(eventId: string): Promise<{ going?: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!(await featureOn("events"))) return { error: "Events aren't available right now." };
  if (!/^[0-9a-f-]{36}$/.test(eventId)) return { error: "Event not found." };
  const db = createAdminClient();
  const { data: ev } = await db.from("events").select("id, status, starts_at, ends_at, capacity").eq("id", eventId).maybeSingle();
  if (!ev || ev.status !== "published") return { error: "Event not found." };
  const { data: existing } = await db.from("event_attendees").select("event_id").eq("event_id", eventId).eq("user_id", user.id).maybeSingle();
  if (existing) {
    await db.from("event_attendees").delete().eq("event_id", eventId).eq("user_id", user.id);
    refresh();
    return { going: false };
  }
  const over = ev.ends_at ?? new Date(Date.parse(ev.starts_at) + 3 * 3600_000).toISOString();
  if (over < new Date().toISOString()) return { error: "This event has ended." };
  if (ev.capacity) {
    const { count } = await db.from("event_attendees").select("user_id", { count: "exact", head: true }).eq("event_id", eventId);
    if ((count ?? 0) >= ev.capacity) return { error: "This event is full." };
  }
  await db.from("event_attendees").insert({ event_id: eventId, user_id: user.id });
  refresh();
  return { going: true };
}
