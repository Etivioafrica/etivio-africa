import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/dash/ui";
import { requireAdmin } from "@/lib/admin";
import { profileNames } from "@/lib/data/admin";
import { EventForm } from "../EventForm";
import { setEventStatus } from "../actions";

export const metadata = { title: "Edit event" };

// Stored in UTC; the form shows West Africa Time (UTC+1).
const toWat = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 3600_000).toISOString().slice(0, 16) : "");

export default async function EditEvent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { db } = await requireAdmin("events");
  const [{ data: e }, { data: communities }, { data: going }] = await Promise.all([
    db.from("events").select("*").eq("id", id).maybeSingle(),
    db.from("communities").select("id, name").eq("status", "active").order("name"),
    db.from("event_attendees").select("user_id, created_at").eq("event_id", id).order("created_at"),
  ]);
  if (!e) notFound();
  const names = await profileNames(db, (going ?? []).map((g) => g.user_id));

  return (
    <div className="et-page">
      <PageHead title={e.title} sub={`${going?.length ?? 0} going`}>
        <Link href={`/events/${e.id}`} className="et-btn et-btn-ghost">
          View page
        </Link>
        <form action={setEventStatus}>
          <input type="hidden" name="id" value={e.id} />
          <input type="hidden" name="status" value={e.status === "cancelled" ? "published" : "cancelled"} />
          <button type="submit" className="et-btn et-btn-ghost">
            {e.status === "cancelled" ? "Restore event" : "Cancel event"}
          </button>
        </form>
      </PageHead>
      <div className="et-grid-main" style={{ gridTemplateColumns: "minmax(0,1fr) 320px" }}>
        <section className="et-card et-card-pad">
          <EventForm
            communities={communities ?? []}
            values={{
              id: e.id,
              title: e.title,
              description: e.description,
              startsAt: toWat(e.starts_at),
              endsAt: toWat(e.ends_at),
              mode: e.mode === "in_person" ? "in_person" : "online",
              joinUrl: e.join_url ?? "",
              venue: e.venue ?? "",
              city: e.city ?? "",
              country: e.country ?? "",
              coverUrl: e.cover_url,
              communityId: e.community_id ?? "",
              capacity: e.capacity ? String(e.capacity) : "",
              status: e.status,
            }}
          />
        </section>
        <section className="et-card">
          <div className="et-card-head">
            <h2>Going</h2>
          </div>
          {going?.length ? (
            <ul className="et-ev-people">
              {going.map((g) => (
                <li key={g.user_id}>
                  <Link href={`/admin/users/${g.user_id}`}>{names.get(g.user_id) ?? "Learner"}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="et-empty">Nobody yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
