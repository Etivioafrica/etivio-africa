import "server-only";
import { emailSeatOpen } from "@/lib/email/notify";
import { formatDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";

// How long an offered seat stays "theirs" before the next person in line is offered one.
export const OFFER_HOURS = 24;
const MAX_ROWS = 5000;

type Row = { id: string; user_id: string | null; created_at: string; notified_at: string | null };

// Pure: who to offer seats to next. `rows` is one intake's waitlist, oldest first. People who already hold a seat are
// skipped; people offered within the offer window count against the free seats, so we never offer more seats than exist.
export function nextInLine(rows: Row[], seatsLeft: number, holders: Set<string>, now = Date.now()): Row[] {
  const live = rows.filter((r) => !r.user_id || !holders.has(r.user_id));
  const stillOffered = live.filter((r) => r.notified_at && now - Date.parse(r.notified_at) < OFFER_HOURS * 3_600_000).length;
  const slots = Math.max(0, seatsLeft - stillOffered);
  return live.filter((r) => !r.notified_at && r.user_id).slice(0, slots);
}

// Offers freed seats to the people waiting for them. Runs from the same scheduled job as the checkout reminders.
// Seats free up when an unpaid hold runs out, when a seller adds seats, or when a purchase is refunded, and nothing
// announces those moments, so this looks for them. Each person is claimed first (notified_at is set only if it was
// still empty), so two overlapping runs can't offer the same seat twice. Returns how many offers went out.
export async function sendWaitlistOffers(): Promise<number> {
  const db = createAdminClient();
  const nowIso = new Date().toISOString();
  const { data: waiting } = await db.from("cohort_waitlist").select("id, cohort_id, user_id, created_at, notified_at").order("created_at").limit(MAX_ROWS);
  if (!waiting?.length) return 0;
  const cohortIds = [...new Set(waiting.map((w) => w.cohort_id))];
  const { data: cohorts } = await db.from("cohorts").select("id, name, starts_at, seat_limit, course_id, product_id").eq("status", "open").gt("starts_at", nowIso).in("id", cohortIds);

  let sent = 0;
  for (const cohort of cohorts ?? []) {
    const { data: taken } = await db.rpc("cohort_seats_taken", { p_cohort: cohort.id });
    const seatsLeft = cohort.seat_limit - (typeof taken === "number" ? taken : cohort.seat_limit);
    if (seatsLeft <= 0) continue;

    const { data: seats } = await db.from("cohort_seats").select("user_id, status, held_until").eq("cohort_id", cohort.id).in("status", ["held", "confirmed"]);
    const holders = new Set((seats ?? []).filter((s) => s.user_id && (s.status === "confirmed" || Date.parse(s.held_until) > Date.now())).map((s) => s.user_id as string));
    const rows = waiting.filter((w) => w.cohort_id === cohort.id);
    // Someone who got a seat no longer needs to wait.
    const got = rows.filter((r) => r.user_id && holders.has(r.user_id)).map((r) => r.id);
    if (got.length) await db.from("cohort_waitlist").delete().in("id", got);

    const picks = nextInLine(rows, seatsLeft, holders);
    if (!picks.length) continue;
    const item = cohort.course_id
      ? await db.from("courses").select("title, slug").eq("id", cohort.course_id).maybeSingle()
      : await db.from("products").select("title, slug").eq("id", cohort.product_id!).maybeSingle();
    if (!item.data) continue;
    const path = `${cohort.course_id ? "/courses/" : "/products/"}${item.data.slug}`;

    for (const pick of picks) {
      const { data: claimed } = await db.from("cohort_waitlist").update({ notified_at: nowIso }).eq("id", pick.id).is("notified_at", null).select("id");
      if (!claimed?.length) continue;
      await db.from("notifications").insert({ user_id: pick.user_id!, kind: "waitlist_seat_open", title: "A seat opened up", body: `A seat is free on ${item.data.title}. Book it before it goes.`.slice(0, 200), href: path });
      await emailSeatOpen(pick.user_id!, cohort.id, OFFER_HOURS, { item: item.data.title, startsAt: formatDate(cohort.starts_at), path });
      sent++;
    }
  }
  return sent;
}
