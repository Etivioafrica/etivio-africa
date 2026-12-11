"use client";
import { useState, useTransition } from "react";
import { CalendarDays, Users } from "lucide-react";
import { closeCohortAction, saveCohortAction } from "@/app/cohorts/actions";
import type { CohortRow, CohortTarget } from "@/lib/data/cohorts-admin";

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
// A date picker gives a day; the intake starts at the beginning of that day in the seller's own time.
const toIso = (day: string) => (day ? new Date(`${day}T00:00:00`).toISOString() : "");

// Intakes of a course or product: when each starts, how many seats it has, and how full it is. Shown on the seller's
// edit page. Intakes only apply to paid items, so `priceMinor` of 0 shows a hint instead of the form.
export function CohortPanel({ target, cohorts, priceMinor, bundle = false }: { target: CohortTarget; cohorts: CohortRow[]; priceMinor: number; bundle?: boolean }) {
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [day, setDay] = useState("");
  const [seats, setSeats] = useState("");
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(null);
  const open = cohorts.find((c) => c.status === "open");
  const run = (fn: () => Promise<{ error?: string; ok?: string }>, done?: () => void) =>
    start(async () => {
      const res = await fn();
      setMsg(res);
      if (res.ok) done?.();
    });

  return (
    <section className="et-card" style={{ marginTop: 16 }} aria-labelledby="cohort-h">
      <h2 id="cohort-h" className="et-pe-head">
        Intakes with limited seats
      </h2>
      <p className="et-muted" style={{ fontSize: 14, marginTop: 0 }}>
        Sell a fixed intake with a start date and a number of seats. When the seats run out, buyers can join a waitlist instead.
      </p>

      {bundle ? (
        <p className="et-muted">A bundle can&apos;t be sold in intakes. Put the intake on the items inside it instead.</p>
      ) : priceMinor <= 0 ? (
        <p className="et-muted">Intakes are for paid items. Set a price first.</p>
      ) : (
        <>
          <ul className="et-pe-list" style={{ listStyle: "none", padding: 0 }}>
            {cohorts.length === 0 && <li className="et-muted">No intakes yet.</li>}
            {cohorts.map((c) => (
              <li key={c.id} style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", padding: "8px 0" }}>
                <div>
                  <strong>{c.name}</strong> <span className="et-tag">{c.status === "open" ? "Open" : "Closed"}</span>
                  <div className="et-muted" style={{ fontSize: 13 }}>
                    <CalendarDays size={13} aria-hidden /> Starts {fmt(c.startsAt)} · <Users size={13} aria-hidden /> {c.confirmed} of {c.seatLimit} seats taken
                    {c.held > 0 && ` (+${c.held} being paid for)`}
                    {c.waiting > 0 && ` · ${c.waiting} on the waitlist`}
                  </div>
                </div>
                {c.status === "open" && (
                  <button type="button" className="et-btn et-btn-ghost" disabled={pending} onClick={() => confirm(`Close “${c.name}”? People who already have a seat keep it.`) && run(() => closeCohortAction(c.id))}>
                    Close intake
                  </button>
                )}
              </li>
            ))}
          </ul>

          {!open && (
            <form
              className="et-form-grid"
              onSubmit={(e) => {
                e.preventDefault();
                run(
                  () => saveCohortAction({ target, name, startsAt: toIso(day), seatLimit: seats }),
                  () => {
                    setName("");
                    setDay("");
                    setSeats("");
                  },
                );
              }}
            >
              <div className="et-field">
                <label htmlFor="co-name">Intake name</label>
                <input id="co-name" className="et-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="March 2027 cohort" required />
              </div>
              <div className="et-field">
                <label htmlFor="co-day">Starts on</label>
                <input id="co-day" type="date" className="et-input" value={day} onChange={(e) => setDay(e.target.value)} required />
                <small className="et-muted">Sales stop on this day.</small>
              </div>
              <div className="et-field">
                <label htmlFor="co-seats">Seats</label>
                <input id="co-seats" className="et-input" inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value.replace(/\D/g, ""))} placeholder="25" required />
              </div>
              <div className="et-field" style={{ alignSelf: "end" }}>
                <button type="submit" className="et-btn et-btn-primary" disabled={pending}>
                  Open intake for sale
                </button>
              </div>
            </form>
          )}
        </>
      )}
      {msg?.error && <p className="et-flash et-flash-warn" role="alert">{msg.error}</p>}
      {msg?.ok && <p className="et-flash" role="status">{msg.ok}</p>}
    </section>
  );
}
