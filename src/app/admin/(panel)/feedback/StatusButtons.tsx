"use client";
import { useTransition } from "react";
import { FEEDBACK_STATUSES, type FeedbackStatus } from "@/lib/feedback";
import { setFeedbackStatus } from "./actions";

export function StatusButtons({ id, status }: { id: string; status: FeedbackStatus }) {
  const [pending, start] = useTransition();
  return (
    <div style={{ display: "flex", gap: 6 }}>
      {FEEDBACK_STATUSES.map((s) => (
        <button key={s} type="button" disabled={pending || s === status} className={`et-btn ${s === status ? "et-btn-primary" : ""}`} onClick={() => start(() => void setFeedbackStatus(id, s))}>
          {s === "new" ? "New" : s === "reviewed" ? "Reviewed" : "Done"}
        </button>
      ))}
    </div>
  );
}
