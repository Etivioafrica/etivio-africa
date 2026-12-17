import { MapPin, Video } from "lucide-react";
import type { EventCard } from "@/lib/data/events";

// Day badge used on event cards: "DEC / 18".
export function EventDate({ at }: { at: string }) {
  const d = new Date(at);
  return (
    <span className="et-ev-date" aria-hidden>
      <small>{d.toLocaleString("en-NG", { month: "short", timeZone: "Africa/Lagos" })}</small>
      <b>{d.toLocaleString("en-NG", { day: "numeric", timeZone: "Africa/Lagos" })}</b>
    </span>
  );
}

export function eventWhen(startsAt: string, endsAt: string | null) {
  const opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" };
  const start = new Date(startsAt).toLocaleString("en-NG", opts);
  if (!endsAt) return `${start} (WAT)`;
  const end = new Date(endsAt).toLocaleString("en-NG", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
  return `${start} to ${end} (WAT)`;
}

export function EventPlace({ e }: { e: EventCard }) {
  return e.mode === "online" ? (
    <span className="et-ev-place">
      <Video size={13} /> Online
    </span>
  ) : (
    <span className="et-ev-place">
      <MapPin size={13} /> {[e.venue, e.city, e.country].filter(Boolean).join(", ") || "In person"}
    </span>
  );
}

