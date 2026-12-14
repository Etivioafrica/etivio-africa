"use client";
import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { FEEDBACK_KINDS, matchFaq, type FeedbackKind } from "@/lib/feedback";
import { submitFeedback } from "@/lib/feedback-queue";

// Colours come from the page's own theme tokens (the chat is rendered inside the .et-h2 wrapper), with the same
// light values as fallbacks.
const INK = "var(--h2-ink, #0b1020)";
const BG = "var(--h2-bg, #ffffff)";
const TINT = "var(--h2-tint, #f3f4f6)";
const LINE = "var(--h2-line, #e5e7eb)";
const BLUE = "var(--h2-blue, #2563eb)";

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
      <button type="button" aria-label="Open chat" onClick={() => setOpen(true)} style={{ position: "fixed", right: 16, bottom: "calc(16px + env(safe-area-inset-bottom))", zIndex: 60, display: "flex", alignItems: "center", gap: 10, height: 52, padding: "0 20px 0 8px", borderRadius: 999, border: 0, background: INK, color: BG, fontWeight: 700, fontSize: 15, cursor: "pointer", boxShadow: "0 8px 24px rgba(11,16,32,.28)" }}>
        <span style={{ position: "relative", width: 36, height: 36, borderRadius: 999, background: BG, display: "grid", placeItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/etivio-mark.svg" alt="" width={22} height={22} />
          <span aria-hidden="true" style={{ position: "absolute", top: 0, right: 0, width: 11, height: 11, borderRadius: 999, background: "#22c55e", border: `2px solid ${INK}` }} />
        </span>
        Chat with us
      </button>
    );

  const bubble = (m: Msg) => ({ alignSelf: m.from === "me" ? "flex-end" : "flex-start", maxWidth: "85%", padding: "9px 12px", borderRadius: 14, whiteSpace: "pre-wrap" as const, fontSize: 14, lineHeight: 1.45, background: m.from === "me" ? INK : TINT, color: m.from === "me" ? BG : INK });

  return (
    <div role="dialog" aria-label="Etivio chat" style={{ position: "fixed", right: 12, bottom: "calc(12px + env(safe-area-inset-bottom))", zIndex: 60, width: "min(380px, calc(100vw - 24px))", height: "min(560px, calc(100dvh - 24px))", display: "flex", flexDirection: "column", background: BG, color: INK, border: `1px solid ${LINE}`, borderRadius: 18, boxShadow: "0 12px 40px rgba(0,0,0,.28)", overflow: "hidden", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", background: INK, color: BG }}>
        <b>Etivio chat</b>
        <button type="button" aria-label="Close chat" onClick={() => setOpen(false)} style={{ background: "none", border: 0, color: BG, fontSize: 22, cursor: "pointer" }}>×</button>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
        {msgs.map((m, i) => (
          <div key={i} style={bubble(m)}>
            {m.text}
            {m.links?.map((l) => (
              <div key={l.href} style={{ marginTop: 6 }}><Link href={l.href} style={{ color: BLUE, fontWeight: 600 }}>{l.label}</Link></div>
            ))}
            {m.action === "send-feedback" && i === msgs.length - 1 && (
              <div style={{ marginTop: 8 }}>
                <button type="button" disabled={busy} onClick={() => { say({ from: "me", text: "Yes, send it" }); void sendFeedback(lastQuestion.current); }} style={{ padding: "6px 12px", borderRadius: 999, border: 0, background: INK, color: BG, cursor: "pointer" }}>Send to the team</button>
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
              <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)} style={{ ...chip, background: kind === k.id ? INK : BG, color: kind === k.id ? BG : INK }}>{k.label}</button>
            ))}
          </div>
        )}
        <div ref={end} />
      </div>
      <form onSubmit={submit} style={{ display: "flex", gap: 8, padding: 10, borderTop: `1px solid ${LINE}` }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder={mode === "feedback" ? "Your feedback…" : "Type your question…"} aria-label="Message" style={{ flex: 1, padding: "10px 12px", borderRadius: 999, border: `1px solid ${LINE}`, background: BG, color: INK, fontSize: 14 }} />
        <button disabled={busy || !text.trim()} style={{ padding: "0 16px", borderRadius: 999, border: 0, background: INK, color: BG, fontWeight: 600, cursor: "pointer" }}>Send</button>
      </form>
    </div>
  );
}

const chip = { padding: "7px 13px", borderRadius: 999, border: `1px solid ${INK}`, background: BG, color: INK, fontSize: 13, cursor: "pointer" } as const;
