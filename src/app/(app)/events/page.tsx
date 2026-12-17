import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { PageHead } from "@/components/dash/ui";
import { getCurrentUser } from "@/lib/auth";
import { featureOn } from "@/lib/data/features";
import { listPastEvents, listUpcomingEvents } from "@/lib/data/events";
import { EventDate, EventPlace, eventWhen } from "./EventDate";
import { GoingButton } from "./GoingButton";

export const metadata = { title: "Events" };

type Props = { searchParams: Promise<{ tab?: string }> };

export default function EventsPage({ searchParams }: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Events searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Events({ searchParams }: Props) {
  const [sp, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!(await featureOn("events"))) redirect("/learn");
  const past = sp.tab === "past";
  const events = past ? await listPastEvents(user.id) : await listUpcomingEvents(user.id);
  return (
    <>
      <PageHead title="Events" sub="Talks, study sessions and meetups. Say you're going and the details land in your hands." />
      <section className="et-card">
        <div className="et-filters">
          <div className="et-tabs">
            <Link href="/events" className={!past ? "is-on" : ""}>
              Upcoming
            </Link>
            <Link href="/events?tab=past" className={past ? "is-on" : ""}>
              Past
            </Link>
          </div>
        </div>
        {events.length ? (
          <ul className="et-ev-list">
            {events.map((e) => (
              <li key={e.id} className="et-ev-row">
                <EventDate at={e.startsAt} />
                <Link href={`/events/${e.id}`} className="et-ev-main">
                  <b>{e.title}</b>
                  <small>{eventWhen(e.startsAt, e.endsAt)}</small>
                  <span className="et-ev-meta">
                    <EventPlace e={e} />
                    <span className="et-ev-place">
                      <Users size={13} /> {e.going} going{e.capacity ? ` of ${e.capacity}` : ""}
                    </span>
                    {e.community && <span className="et-tag">{e.community.name}</span>}
                  </span>
                </Link>
                {!past && <GoingButton eventId={e.id} going={e.imGoing} small />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="et-empty">{past ? "No past events yet." : "No upcoming events right now. Check back soon."}</p>
        )}
      </section>
    </>
  );
}
