"use client";
import { useState } from "react";
import { FEEDBACK_KINDS, type FeedbackKind } from "@/lib/feedback";
import { submitFeedback } from "@/lib/feedback-queue";

export function FeedbackForm({ signedIn }: { signedIn: boolean }) {
  const [kind, setKind] = useState<FeedbackKind>("idea");
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"sent" | "queued" | null>(null);
  const [error, setError] = useState("");

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    if (website) return setDone("sent");
    setBusy(true);
    setError("");
    const res = await submitFeedback({ kind, message, rating, email, page: document.referrer ? new URL(document.referrer).pathname : "/feedback", source: "page" });
    setBusy(false);
    if (res.status === "error") return setError(res.error ?? "That couldn't be sent.");
    setDone(res.status);
  }

  if (done)
    return (
      <div className="et-card et-card-pad" style={{ textAlign: "center" }}>
        <h2 style={{ margin: "0 0 6px" }}>{done === "sent" ? "Thank you!" : "Saved on your device"}</h2>
        <p style={{ margin: 0 }}>{done === "sent" ? "We read every message. It helps us make Etivio better." : "You're offline. We'll send it automatically the next time you open Etivio with a connection."}</p>
      </div>
    );

  return (
    <form onSubmit={send} className="et-card et-card-pad et-form">
      <div className="et-field">
        <label>What is this about?</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {FEEDBACK_KINDS.map((k) => (
            <button key={k.id} type="button" className={`et-btn ${kind === k.id ? "et-btn-primary" : ""}`} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
      </div>
      <div className="et-field">
        <label htmlFor="fb-msg">Tell us what happened, or what you&apos;d like</label>
        <textarea id="fb-msg" rows={6} required minLength={5} maxLength={3000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="The more detail, the better." />
      </div>
      <div className="et-field">
        <label>How is your experience so far? (optional)</label>
        <div style={{ display: "flex", gap: 6 }} role="group" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" aria-label={`${n} out of 5`} aria-pressed={rating === n} onClick={() => setRating(rating === n ? null : n)} style={{ fontSize: 26, lineHeight: 1, background: "none", border: 0, cursor: "pointer", color: rating !== null && n <= rating ? "#f5a623" : "#c3cad6" }}>
              ★
            </button>
          ))}
        </div>
      </div>
      {!signedIn && (
        <div className="et-field">
          <label htmlFor="fb-email">Email (optional, only if you want a reply)</label>
          <input id="fb-email" type="email" maxLength={200} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      )}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} />
      {error && <p role="alert" style={{ color: "#c0392b", margin: 0 }}>{error}</p>}
      <button className="et-btn et-btn-primary" disabled={busy || message.trim().length < 5}>
        {busy ? "Sending…" : "Send feedback"}
      </button>
    </form>
  );
}
