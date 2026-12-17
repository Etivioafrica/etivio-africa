import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHead, Status } from "@/components/dash/ui";
import { requireAdmin } from "@/lib/admin";
import { pastCutoff } from "@/lib/data/events";
import { eventWhen } from "@/app/(app)/events/EventDate";

export const metadata = { title: "Events" };

export default async function AdminEvents({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { db } = await requireAdmin("events");
  const tab = (await searchParams).tab === "past" ? "past" : "upcoming";
  const cut = pastCutoff();
  let q = db.from("events").select("id, title, starts_at, ends_at, mode, status, city, capacity");
  q = tab === "past" ? q.lt("starts_at", cut).order("starts_at", { ascending: false }) : q.gte("starts_at", cut).order("starts_at");
  const { data: events } = await q.limit(200);
  const ids = (events ?? []).map((e) => e.id);
  const { data: going } = ids.length ? await db.from("event_attendees").select("event_id").in("event_id", ids) : { data: [] };
  const count = new Map<string, number>();
  for (const g of going ?? []) count.set(g.event_id, (count.get(g.event_id) ?? 0) + 1);

  return (
    <div className="et-page">
      <PageHead title="Events" sub="Talks, study sessions and meetups. They show on Highway and the Events page.">
        <Link href="/admin/events/new" className="et-btn et-btn-primary">
          <Plus size={15} /> New event
        </Link>
      </PageHead>
      <section className="et-card">
        <div className="et-filters">
          <div className="et-tabs">
            <Link href="/admin/events" className={tab === "upcoming" ? "is-on" : ""}>
              Upcoming
            </Link>
            <Link href="/admin/events?tab=past" className={tab === "past" ? "is-on" : ""}>
              Past
            </Link>
          </div>
        </div>
        {events?.length ? (
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>When</th>
                  <th>Where</th>
                  <th className="et-th-right">Going</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <Link href={`/admin/events/${e.id}`}>
                        <b>{e.title}</b>
                      </Link>
                    </td>
                    <td>
                      <small>{eventWhen(e.starts_at, e.ends_at)}</small>
                    </td>
                    <td>{e.mode === "online" ? "Online" : e.city || "In person"}</td>
                    <td className="et-td-right">
                      {count.get(e.id) ?? 0}
                      {e.capacity ? ` / ${e.capacity}` : ""}
                    </td>
                    <td>
                      <Status value={e.status === "published" ? "active" : e.status} label={e.status === "published" ? "Published" : e.status === "draft" ? "Draft" : "Cancelled"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="et-empty">{tab === "past" ? "No past events." : "No upcoming events. Create one to show it on Highway."}</p>
        )}
      </section>
    </div>
  );
}
