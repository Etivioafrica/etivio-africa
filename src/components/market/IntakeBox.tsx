"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { CalendarDays, Users } from "lucide-react";
import { joinWaitlistAction, leaveWaitlistAction } from "@/app/cohorts/actions";

export type IntakeView = { id: string; name: string; startsAt: string; seatsLeft: number; state: "open" | "full" | "closed"; onWaitlist: boolean };

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

// The start date and seats left of a cohort pack, shown above the buy button. When it's full, buyers join a waitlist.
export function IntakeNote({ intake }: { intake: IntakeView }) {
  const few = intake.state === "open" && intake.seatsLeft <= 5;
  return (
    <div className="et-intake" style={{ margin: "0 0 10px", fontSize: 14 }}>
      <div>
        <strong>{intake.name}</strong>
      </div>
      <div className="et-muted">
        <CalendarDays size={13} aria-hidden /> {intake.state === "closed" ? "Started" : "Starts"} {fmt(intake.startsAt)}
      </div>
      <div className={few || intake.state === "full" ? undefined : "et-muted"} style={few || intake.state === "full" ? { color: "var(--et-warn, #b45309)" } : undefined}>
        <Users size={13} aria-hidden /> {intake.state === "open" ? `${intake.seatsLeft} ${intake.seatsLeft === 1 ? "seat" : "seats"} left` : intake.state === "full" ? "Sold out" : "Enrolment has closed"}
      </div>
    </div>
  );
}

// Shown in place of the buy buttons when an intake is full or closed.
export function WaitlistBox({ intake, signedIn, next }: { intake: IntakeView; signedIn: boolean; next: string }) {
  const [pending, start] = useTransition();
  const [on, setOn] = useState(intake.onWaitlist);
  const [msg, setMsg] = useState<string | null>(null);
  if (intake.state === "closed") return <span className="et-btn et-ud-cta et-ud-outline" aria-disabled="true">Enrolment has closed</span>;
  if (!signedIn)
    return (
      <Link href={`/login?next=${encodeURIComponent(next)}`} className="et-btn et-btn-primary et-ud-cta">
        Sign in to join the waitlist
      </Link>
    );
  return (
    <div className="et-buy">
      <button
        type="button"
        className={`et-btn et-ud-cta ${on ? "et-ud-outline" : "et-btn-primary"}`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await (on ? leaveWaitlistAction(intake.id) : joinWaitlistAction(intake.id));
            if (!res.error) setOn(!on);
            setMsg(res.error ?? res.ok ?? null);
          })
        }
      >
        {on ? "Leave the waitlist" : "Join the waitlist"}
      </button>
      {msg && (
        <p className="et-muted" role="status" style={{ fontSize: 13, margin: "8px 0 0" }}>
          {msg}
        </p>
      )}
    </div>
  );
}
