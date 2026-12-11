import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Creating, editing and closing the intakes of a cohort pack. The seller (or a super admin) runs these; buyers never do.

export type CohortActor = { id: string; isAdmin: boolean };
export type CohortTarget = { type: "course" | "product"; id: string };
export type CohortInput = { id?: string; target: CohortTarget; name: string; startsAt: string; seatLimit: number | string };
export type CohortResult = { ok?: string; error?: string };

export const SEATS_MAX = 10_000;
export const NAME_MAX = 80;

// Pure: what's wrong with this intake, if anything. `taken` is how many seats are already held or paid for.
export function checkCohort(input: { name: string; startsAt: string; seatLimit: number | string }, taken = 0, now = Date.now()): { error?: string; value?: { name: string; startsAt: string; seatLimit: number } } {
  const name = input.name.trim();
  if (!name) return { error: "Give this intake a name, like “March 2027 cohort”." };
  if (name.length > NAME_MAX) return { error: `Keep the name under ${NAME_MAX} characters.` };
  const seatLimit = typeof input.seatLimit === "number" ? input.seatLimit : Number(String(input.seatLimit).trim());
  if (!Number.isInteger(seatLimit) || seatLimit < 1) return { error: "Seats must be a whole number, at least 1." };
  if (seatLimit > SEATS_MAX) return { error: `Seats can be at most ${SEATS_MAX.toLocaleString()}.` };
  if (seatLimit < taken) return { error: `${taken} ${taken === 1 ? "seat is" : "seats are"} already taken, so it can't go below ${taken}.` };
  const at = new Date(input.startsAt).getTime();
  if (!Number.isFinite(at)) return { error: "Pick a start date." };
  if (at <= now) return { error: "The start date has to be in the future." };
  return { value: { name, startsAt: new Date(at).toISOString(), seatLimit } };
}

// Who may change this item's intakes: the person who made it, or a super admin.
async function ownerOf(target: CohortTarget) {
  const db = createAdminClient();
  if (target.type === "course") {
    const { data } = await db.from("courses").select("instructor_id, price_minor").eq("id", target.id).maybeSingle();
    return data ? { ownerId: data.instructor_id, priceMinor: data.price_minor, bundle: false } : null;
  }
  const { data } = await db.from("products").select("creator_id, price_minor, kind").eq("id", target.id).maybeSingle();
  return data ? { ownerId: data.creator_id, priceMinor: data.price_minor, bundle: data.kind === "bundle" } : null;
}

async function taken(cohortId: string) {
  const { data } = await createAdminClient().rpc("cohort_seats_taken", { p_cohort: cohortId });
  return typeof data === "number" ? data : 0;
}

export async function saveCohort(actor: CohortActor, input: CohortInput): Promise<CohortResult> {
  const item = await ownerOf(input.target);
  if (!item) return { error: "That item no longer exists." };
  if (item.ownerId !== actor.id && !actor.isAdmin) return { error: "You can only manage intakes on your own items." };
  if (item.bundle) return { error: "A bundle can't be sold in intakes. Put the intake on the items inside it instead." };
  if (item.priceMinor <= 0) return { error: "Intakes are for paid items. Set a price first." };

  const db = createAdminClient();
  const checked = checkCohort(input, input.id ? await taken(input.id) : 0);
  if (!checked.value) return { error: checked.error };
  const row = { name: checked.value.name, starts_at: checked.value.startsAt, seat_limit: checked.value.seatLimit };

  if (input.id) {
    const { data: found } = await db.from("cohorts").select("id, course_id, product_id, status").eq("id", input.id).maybeSingle();
    if (!found || (found.course_id ?? found.product_id) !== input.target.id) return { error: "That intake no longer exists." };
    if (found.status !== "open") return { error: "That intake is closed. Open a new one instead." };
    const { error } = await db.from("cohorts").update(row).eq("id", input.id);
    return error ? { error: "Couldn't save that. Try again." } : { ok: "Intake updated." };
  }

  const { error } = await db.from("cohorts").insert({ ...row, created_by: actor.id, ...(input.target.type === "course" ? { course_id: input.target.id } : { product_id: input.target.id }) });
  // The database allows one open intake per item; a second one trips its unique index.
  if (error?.code === "23505") return { error: "This item already has an open intake. Close it before opening a new one." };
  return error ? { error: "Couldn't save that. Try again." } : { ok: "Intake opened for sale." };
}

// Stops selling an intake. People who already hold a seat keep it.
export async function closeCohort(actor: CohortActor, id: string): Promise<CohortResult> {
  const db = createAdminClient();
  const { data: c } = await db.from("cohorts").select("id, course_id, product_id").eq("id", id).maybeSingle();
  if (!c) return { error: "That intake no longer exists." };
  const target: CohortTarget = c.course_id ? { type: "course", id: c.course_id } : { type: "product", id: c.product_id! };
  const item = await ownerOf(target);
  if (!item || (item.ownerId !== actor.id && !actor.isAdmin)) return { error: "You can only manage intakes on your own items." };
  const { error } = await db.from("cohorts").update({ status: "closed" }).eq("id", id);
  return error ? { error: "Couldn't close that. Try again." } : { ok: "Intake closed. People who already have a seat keep it." };
}

export type CohortRow = { id: string; name: string; startsAt: string; seatLimit: number; status: "open" | "closed"; confirmed: number; held: number; waiting: number };

// Every intake of an item, newest first, with how it is filling up. Only the owner or a super admin sees this.
export async function listCohorts(actor: CohortActor, target: CohortTarget): Promise<CohortRow[]> {
  const item = await ownerOf(target);
  if (!item || (item.ownerId !== actor.id && !actor.isAdmin)) return [];
  const db = createAdminClient();
  const { data: cohorts } = await db
    .from("cohorts")
    .select("id, name, starts_at, seat_limit, status")
    .eq(target.type === "course" ? "course_id" : "product_id", target.id)
    .order("starts_at", { ascending: false });
  if (!cohorts?.length) return [];
  const ids = cohorts.map((c) => c.id);
  const [{ data: seats }, { data: waiting }] = await Promise.all([
    db.from("cohort_seats").select("cohort_id, status, held_until").in("cohort_id", ids).in("status", ["held", "confirmed"]),
    db.from("cohort_waitlist").select("cohort_id").in("cohort_id", ids),
  ]);
  const now = Date.now();
  return cohorts.map((c) => ({
    id: c.id,
    name: c.name,
    startsAt: c.starts_at,
    seatLimit: c.seat_limit,
    status: c.status as "open" | "closed",
    confirmed: (seats ?? []).filter((s) => s.cohort_id === c.id && s.status === "confirmed").length,
    held: (seats ?? []).filter((s) => s.cohort_id === c.id && s.status === "held" && new Date(s.held_until).getTime() > now).length,
    waiting: (waiting ?? []).filter((w) => w.cohort_id === c.id).length,
  }));
}
