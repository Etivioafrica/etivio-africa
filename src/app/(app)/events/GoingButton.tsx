"use client";
import { useState, useTransition } from "react";
import { Check, CalendarPlus } from "lucide-react";
import { toggleGoing } from "./actions";

export function GoingButton({ eventId, going, small = false }: { eventId: string; going: boolean; small?: boolean }) {
  const [on, setOn] = useState(going);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="et-ev-going">
      <button
        type="button"
        disabled={pending}
        className={`et-btn ${on ? "et-btn-success" : "et-btn-primary"}${small ? " et-btn-sm" : ""}`}
        onClick={() =>
          start(async () => {
            const res = await toggleGoing(eventId);
            if (res.error) setError(res.error);
            else {
              setError(null);
              setOn(!!res.going);
            }
          })
        }
      >
        {on ? <Check size={15} /> : <CalendarPlus size={15} />} {on ? "Going" : "I'm going"}
      </button>
      {error && <small className="et-ev-error">{error}</small>}
    </span>
  );
}
