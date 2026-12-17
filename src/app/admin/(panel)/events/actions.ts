"use server";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin";
import { isCountry } from "@/lib/countries";
import type { FormState } from "@/app/(app)/teach/actions";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
// The form's date-time fields are West Africa Time (UTC+1, no daylight saving).
const wat = (v: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? new Date(`${v}:00+01:00`).toISOString() : null);

export async function saveEvent(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("events");
  const id = str(fd, "id");
  const title = str(fd, "title");
  const startsAt = wat(str(fd, "starts_at"));
  const endsAt = str(fd, "ends_at") ? wat(str(fd, "ends_at")) : null;
  const mode = str(fd, "mode") === "in_person" ? "in_person" : "online";
  const joinUrl = str(fd, "join_url");
  const country = str(fd, "country");
  const capacity = Number(str(fd, "capacity")) || null;
  if (title.length < 4 || title.length > 120) return { error: "Give the event a title (4 to 120 characters)." };
  if (!startsAt) return { error: "Pick when it starts." };
  if (endsAt && endsAt <= startsAt) return { error: "It has to end after it starts." };
  if (mode === "online" && joinUrl && !/^https?:\/\//i.test(joinUrl)) return { error: "The join link must start with https://" };
  if (mode === "in_person" && !str(fd, "venue") && !str(fd, "city")) return { error: "Add a venue or city for an in-person event." };
  const row = {
    title,
    description: str(fd, "description").slice(0, 4000),
    starts_at: startsAt,
    ends_at: endsAt,
    mode,
    join_url: mode === "online" ? joinUrl || null : null,
    venue: mode === "in_person" ? str(fd, "venue").slice(0, 200) || null : null,
    city: mode === "in_person" ? str(fd, "city").slice(0, 80) || null : null,
    country: mode === "in_person" && isCountry(country) ? country : null,
    cover_url: str(fd, "cover") || null,
    community_id: /^[0-9a-f-]{36}$/.test(str(fd, "community_id")) ? str(fd, "community_id") : null,
    capacity: capacity && capacity > 0 ? Math.min(capacity, 100000) : null,
    status: str(fd, "status") === "draft" ? "draft" : "published",
    updated_at: new Date().toISOString(),
  };
  if (id) {
    const { error } = await db.from("events").update(row).eq("id", id);
    if (error) return { error: "Could not save the event." };
    await audit(admin.id, "event.update", { type: "event", id });
    refresh();
    return { ok: "Saved." };
  }
  const { data, error } = await db.from("events").insert({ ...row, created_by: admin.id }).select("id").single();
  if (error || !data) return { error: "Could not create the event." };
  await audit(admin.id, "event.create", { type: "event", id: data.id });
  redirect(`/admin/events/${data.id}`);
}

export async function setEventStatus(fd: FormData) {
  const { admin, db } = await requireAdmin("events");
  const id = str(fd, "id");
  const status = str(fd, "status");
  if (!["published", "cancelled", "draft"].includes(status)) return;
  await db.from("events").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  await audit(admin.id, `event.${status}`, { type: "event", id });
  refresh();
}

