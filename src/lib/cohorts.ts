import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Cohort packs: a course or product sold for a fixed intake, with a start date and a limited number of seats.
// The database owns the seat count (see migration 0074): taking a seat happens under a lock, so this file only asks.

export type CohortInfo = {
  id: string;
  name: string;
  startsAt: string;
  seatLimit: number;
  seatsLeft: number;
  state: CohortState;
};

// open: seats left and not started. full: no seats left. closed: the seller closed it, or its start date has passed.
export type CohortState = "open" | "full" | "closed";

export const SEAT_HOLD_MINUTES = 30;

// Pure so it can be tested without a database.
export function cohortState(c: { status: string; startsAt: string; seatLimit: number; taken: number }, now = Date.now()): { seatsLeft: number; state: CohortState } {
  const seatsLeft = Math.max(0, c.seatLimit - c.taken);
  if (c.status !== "open" || new Date(c.startsAt).getTime() <= now) return { seatsLeft, state: "closed" };
  return { seatsLeft, state: seatsLeft === 0 ? "full" : "open" };
}

type Ref = { type: "course" | "product"; id: string };
const key = (r: Ref) => `${r.type}:${r.id}`;

// The open intake for each item that has one, with how many seats are left right now.
export async function cohortsFor(refs: Ref[]): Promise<Map<string, CohortInfo>> {
  const out = new Map<string, CohortInfo>();
  const courseIds = refs.filter((r) => r.type === "course").map((r) => r.id);
  const productIds = refs.filter((r) => r.type === "product").map((r) => r.id);
  if (!courseIds.length && !productIds.length) return out;
  const db = createAdminClient();
  const [{ data: byCourse }, { data: byProduct }] = await Promise.all([
    courseIds.length ? db.from("cohorts").select("id, course_id, product_id, name, starts_at, seat_limit, status").eq("status", "open").in("course_id", courseIds) : Promise.resolve({ data: [] }),
    productIds.length ? db.from("cohorts").select("id, course_id, product_id, name, starts_at, seat_limit, status").eq("status", "open").in("product_id", productIds) : Promise.resolve({ data: [] }),
  ]);
  const cohorts = [...(byCourse ?? []), ...(byProduct ?? [])];
  if (!cohorts.length) return out;
  const { data: seats } = await db
    .from("cohort_seats")
    .select("cohort_id, status, held_until")
    .in("cohort_id", cohorts.map((c) => c.id))
    .in("status", ["held", "confirmed"]);
  const now = Date.now();
  const taken = new Map<string, number>();
  for (const s of seats ?? []) if (s.status === "confirmed" || new Date(s.held_until).getTime() > now) taken.set(s.cohort_id, (taken.get(s.cohort_id) ?? 0) + 1);
  for (const c of cohorts) {
    const state = cohortState({ status: c.status, startsAt: c.starts_at, seatLimit: c.seat_limit, taken: taken.get(c.id) ?? 0 }, now);
    out.set(c.course_id ? `course:${c.course_id}` : `product:${c.product_id}`, { id: c.id, name: c.name, startsAt: c.starts_at, seatLimit: c.seat_limit, ...state });
  }
  return out;
}

// Holds a seat for every cohort item in an order. Returns the cohorts that couldn't be held (full or closed);
// when any fail, the seats that were taken are given back so nothing stays held for an order that won't go ahead.
export async function holdSeats(orderId: string, items: (Ref & { cohort?: { id: string } | null })[], who: { email: string; userId: string | null }): Promise<Ref[]> {
  const wanted = items.filter((i) => i.cohort);
  if (!wanted.length) return [];
  const db = createAdminClient();
  const failed: Ref[] = [];
  for (const item of wanted) {
    const { data } = await db.rpc("reserve_cohort_seat", { p_cohort: item.cohort!.id, p_order: orderId, p_email: who.email, p_user: who.userId, p_hold_minutes: SEAT_HOLD_MINUTES });
    if (data !== "ok") failed.push({ type: item.type, id: item.id });
  }
  if (failed.length) await db.rpc("release_cohort_seats", { p_order: orderId });
  return failed;
}

// The payment cleared: make the held seats permanent. Returns the cohorts whose seat was lost (the hold had run out and
// the intake filled meanwhile), so the caller can credit the buyer instead of leaving them paid with no seat.
export async function confirmSeats(orderId: string): Promise<string[]> {
  const { data } = await createAdminClient().rpc("confirm_cohort_seats", { p_order: orderId });
  return Array.isArray(data) ? data : [];
}

export async function releaseSeats(orderId: string): Promise<void> {
  await createAdminClient().rpc("release_cohort_seats", { p_order: orderId });
}

export { key as cohortKey };

// What a course or product page shows: its open intake, and whether this visitor is already on the waitlist.
export type PublicCohort = CohortInfo & { onWaitlist: boolean };
export async function publicCohort(ref: Ref, userId: string | null): Promise<PublicCohort | null> {
  const found = (await cohortsFor([ref])).get(key(ref));
  if (!found) return null;
  if (!userId) return { ...found, onWaitlist: false };
  const { data } = await createAdminClient().from("cohort_waitlist").select("id").eq("cohort_id", found.id).eq("user_id", userId).maybeSingle();
  return { ...found, onWaitlist: !!data };
}

// Joins the waitlist of an open intake. Signed-in only, so the list can't be filled with made-up emails.
export async function joinWaitlist(cohortId: string, user: { id: string; email: string }): Promise<{ ok?: string; error?: string }> {
  const db = createAdminClient();
  const { data: c } = await db.from("cohorts").select("id, status, starts_at").eq("id", cohortId).maybeSingle();
  if (!c || c.status !== "open" || new Date(c.starts_at).getTime() <= Date.now()) return { error: "This intake has closed." };
  const { error } = await db.from("cohort_waitlist").upsert({ cohort_id: cohortId, user_id: user.id, email: user.email.toLowerCase() }, { onConflict: "cohort_id,email", ignoreDuplicates: true });
  return error ? { error: "Couldn't add you to the waitlist. Try again." } : { ok: "You're on the waitlist. We'll email you if a seat opens." };
}

export async function leaveWaitlist(cohortId: string, userId: string): Promise<{ ok?: string; error?: string }> {
  const { error } = await createAdminClient().from("cohort_waitlist").delete().eq("cohort_id", cohortId).eq("user_id", userId);
  return error ? { error: "Couldn't update the waitlist. Try again." } : { ok: "You're off the waitlist." };
}
