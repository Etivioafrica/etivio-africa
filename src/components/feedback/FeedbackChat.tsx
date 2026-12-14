"use client";
import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { FEEDBACK_KINDS, matchFaq, type FeedbackKind } from "@/lib/feedback";
import { submitFeedback } from "@/lib/feedback-queue";

type Msg = { from: "bot" | "me"; text: string; links?: { label: string; href: string }[]; action?: "send-feedback" };
type Mode = "ask" | "feedback";

const HELLO: Msg = { from: "bot", text: "Hi! Ask me how Etivio works, or tell us what you think. What would you like to do?" };

// The floating chat box on public pages. Answers come from the help centre (no AI, no cost); anything it can't answer,
// or anything the visitor wants to tell us, goes to the feedback inbox.
export function FeedbackChat() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("ask");
  const [kind, setKind] = useState<FeedbackKind>("idea");
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const lastQuestion = useRef("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [msgs, open]);

  const say = (...m: Msg[]) => setMsgs((x) => [...x, ...m]);

  async function sendFeedback(message: string) {
    setBusy(true);
    const res = await submitFeedback({ kind: mode === "feedback" ? kind : "other", message, rating: null, email: "", page: location.pathname, source: "chat" });
    setBusy(false);
    if (res.status === "error") return say({ from: "bot", text: res.error ?? "That couldn't be sent. Please try again." });
    say({ from: "bot", text: res.status === "sent" ? "Thank you, the team has it." : "You're offline, so I've saved this on your device. It will be sent when you're back online." });
    setMode("ask");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setText("");
    say({ from: "me", text: t });
    if (mode === "feedback") return sendFeedback(t);
    lastQuestion.current = t;
    const hits = matchFaq(t);
    if (hits.length)
      say({ from: "bot", text: hits.map((h) => `${h.q}\n${h.a}`).join("\n\n"), links: [{ label: "More in the Help centre", href: "/help" }] });
    else say({ from: "bot", text: "I couldn't find an answer to that. Want me to send it to the team?", action: "send-feedback" });
  }

  const pick = (m: Mode) => {
    setMode(m);
    say({ from: "me", text: m === "ask" ? "I have a question" : "I want to leave feedback" }, { from: "bot", text: m === "ask" ? "Go ahead, type your question." : "Pick what it's about, then type your message." });
  };

  if (!open)
    return (
      <button type="button" aria-label="Open chat" onClick={() => setOpen(true)} style={{ position: "fixed", right: 18, bottom: "calc(18px + env(safe-area-inset-bottom))", zIndex: 60, width: 58, height: 58, borderRadius: 999, border: 0, background: "#0a0a0a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 6px 20px rgba(0,0,0,.25)" }}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 3.5V18H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" fill="#fff" />
          <circle cx="8.5" cy="11" r="1.4" fill="#0a0a0a" />
          <circle cx="12.5" cy="11" r="1.4" fill="#0a0a0a" />
          <circle cx="16.5" cy="11" r="1.4" fill="#0a0a0a" />
        </svg>
        <span aria-hidden="true" style={{ position: "absolute", top: 3, right: 3, width: 12, height: 12, borderRadius: 999, background: "#22c55e", border: "2px solid #0a0a0a" }} />
      </button>
    );

  const bubble = (m: Msg) => ({ alignSelf: m.from === "me" ? "flex-end" : "flex-start", maxWidth: "85%", padding: "9px 12px", borderRadius: 14, whiteSpace: "pre-wrap" as const, fontSize: 14, lineHeight: 1.45, background: m.from === "me" ? "#0a0a0a" : "#eef1f6", color: m.from === "me" ? "#fff" : "#0a0f1a" });

  return (
    <div role="dialog" aria-label="Etivio chat" style={{ position: "fixed", right: 12, bottom: "calc(12px + env(safe-area-inset-bottom))", zIndex: 60, width: "min(380px, calc(100vw - 24px))", height: "min(560px, calc(100dvh - 24px))", display: "flex", flexDirection: "column", background: "#fff", color: "#0a0f1a", borderRadius: 18, boxShadow: "0 12px 40px rgba(0,0,0,.28)", overflow: "hidden", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", background: "#0a0a0a", color: "#fff" }}>
        <b>Etivio chat</b>
        <button type="button" aria-label="Close chat" onClick={() => setOpen(false)} style={{ background: "none", border: 0, color: "#fff", fontSize: 22, cursor: "pointer" }}>×</button>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
        {msgs.map((m, i) => (
          <div key={i} style={bubble(m)}>
            {m.text}
            {m.links?.map((l) => (
              <div key={l.href} style={{ marginTop: 6 }}><Link href={l.href} style={{ color: "#0a0a0a", fontWeight: 600 }}>{l.label}</Link></div>
            ))}
            {m.action === "send-feedback" && i === msgs.length - 1 && (
              <div style={{ marginTop: 8 }}>
                <button type="button" disabled={busy} onClick={() => { say({ from: "me", text: "Yes, send it" }); void sendFeedback(lastQuestion.current); }} style={{ padding: "6px 12px", borderRadius: 999, border: 0, background: "#0a0a0a", color: "#fff", cursor: "pointer" }}>Send to the team</button>
              </div>
            )}
          </div>
        ))}
        {msgs.length === 1 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={() => pick("ask")} style={chip}>Ask a question</button>
            <button type="button" onClick={() => pick("feedback")} style={chip}>Leave feedback</button>
          </div>
        )}
        {mode === "feedback" && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {FEEDBACK_KINDS.map((k) => (
              <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)} style={{ ...chip, background: kind === k.id ? "#0a0a0a" : "#fff", color: kind === k.id ? "#fff" : "#0a0a0a" }}>{k.label}</button>
            ))}
          </div>
        )}
        <div ref={end} />
      </div>
      <form onSubmit={submit} style={{ display: "flex", gap: 8, padding: 10, borderTop: "1px solid #e2e7f0" }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder={mode === "feedback" ? "Your feedback…" : "Type your question…"} aria-label="Message" style={{ flex: 1, padding: "10px 12px", borderRadius: 999, border: "1px solid #cfd6e3", fontSize: 14 }} />
        <button disabled={busy || !text.trim()} style={{ padding: "0 16px", borderRadius: 999, border: 0, background: "#0a0a0a", color: "#fff", fontWeight: 600, cursor: "pointer" }}>Send</button>
      </form>
    </div>
  );
}

const chip = { padding: "7px 13px", borderRadius: 999, border: "1px solid #0a0a0a", background: "#fff", color: "#0a0a0a", fontSize: 13, cursor: "pointer" } as const;
