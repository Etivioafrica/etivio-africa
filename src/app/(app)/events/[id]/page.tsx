import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarClock, ExternalLink, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { featureOn } from "@/lib/data/features";
import { eventOver, getEvent } from "@/lib/data/events";
import { isStaff } from "@/lib/roles";
import { EventPlace, eventWhen } from "../EventDate";
import { GoingButton } from "../GoingButton";

export const metadata = { title: "Event" };

type Props = { params: Promise<{ id: string }> };

export default function EventPage({ params }: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <EventView params={params} />
      </Suspense>
    </div>
  );
}

async function EventView({ params }: Props) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  if (!(await featureOn("events"))) redirect("/learn");
  const e = await getEvent(id, user.id, isStaff(user.roles));
  if (!e) notFound();
  const over = eventOver(e.startsAt, e.endsAt);
  const full = !!e.capacity && e.going >= e.capacity && !e.imGoing;
  return (
    <>
      <Link href="/events" className="et-ev-back">
        ← All events
      </Link>
      <article className="et-card et-ev-detail">
        {e.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={e.coverUrl} alt="" className="et-ev-cover" />
        )}
        <div className="et-card-pad">
          {e.status === "cancelled" && <span className="et-status et-status-red">Cancelled</span>}
          <h1 className="et-ev-title">{e.title}</h1>
          <div className="et-ev-meta is-lg">
            <span className="et-ev-place">
              <CalendarClock size={15} /> {eventWhen(e.startsAt, e.endsAt)}
            </span>
            <EventPlace e={e} />
            <span className="et-ev-place">
              <Users size={15} /> {e.going} going{e.capacity ? ` of ${e.capacity}` : ""}
            </span>
          </div>
          {e.status === "published" && !over && (
            <div className="et-ev-actions">
              {full ? <span className="et-tag">Full</span> : <GoingButton eventId={e.id} going={e.imGoing} />}
              {e.joinUrl && e.mode === "online" && (
                <a href={e.joinUrl} target="_blank" rel="noopener noreferrer" className="et-btn et-btn-ghost">
                  <ExternalLink size={15} /> Join link
                </a>
              )}
              {!e.imGoing && e.mode === "online" && <small className="et-muted">The join link shows once you say you&apos;re going.</small>}
            </div>
          )}
          {e.description && <p className="et-ev-desc">{e.description}</p>}
          {e.community && (
            <p className="et-muted">
              Hosted with <Link href={`/communities/${e.community.slug}`}>{e.community.name}</Link>
            </p>
          )}
        </div>
      </article>
    </>
  );
}
