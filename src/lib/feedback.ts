// Feedback rules shared by the page, the chat box, the API and the tests. Pure: no I/O.
import { HELP } from "@/lib/help";

export const FEEDBACK_KINDS = [
  { id: "bug", label: "Something's broken" },
  { id: "idea", label: "An idea or request" },
  { id: "praise", label: "Something I like" },
  { id: "other", label: "Something else" },
] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]["id"];
export const FEEDBACK_STATUSES = ["new", "reviewed", "done"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
export const MAX_FEEDBACK_PER_HOUR = 5;

export type FeedbackInput = { kind: FeedbackKind; message: string; rating: number | null; email: string; page: string; source: "page" | "chat"; clientId: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isKind = (v: unknown): v is FeedbackKind => FEEDBACK_KINDS.some((k) => k.id === v);

// Cleans whatever the client sent. Returns the tidy input, or the message to show the sender.
export function cleanFeedback(raw: unknown): { ok: FeedbackInput } | { error: string } {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const message = String(b.message ?? "").trim().slice(0, 3000);
  if (message.length < 5) return { error: "Please write a little more." };
  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 200);
  if (email && !EMAIL.test(email)) return { error: "That email address doesn't look right." };
  const rating = Number(b.rating);
  const clientId = String(b.clientId ?? "").replace(/[^a-z0-9-]/gi, "").slice(0, 64);
  return {
    ok: {
      kind: isKind(b.kind) ? b.kind : "idea",
      message,
      rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null,
      email,
      // Only the path is kept, so no query string (which can carry tokens) is ever stored.
      page: String(b.page ?? "").split(/[?#]/)[0].slice(0, 300),
      source: b.source === "chat" ? "chat" : "page",
      clientId,
    },
  };
}

const STOP = new Set(["the", "a", "an", "is", "are", "do", "does", "i", "how", "can", "to", "my", "of", "on", "in", "for", "and", "or", "it", "what", "me", "you", "etivio", "get", "with", "be", "this", "that"]);
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));

// Finds the help-centre answers closest to a question: no AI, no cost. Returns up to `n` that share enough words.
export function matchFaq(question: string, n = 2): { q: string; a: string; topic: string }[] {
  const want = new Set(words(question));
  if (!want.size) return [];
  return HELP.flatMap((t) => t.faqs.map((f) => ({ ...f, topic: t.id })))
    .map((f) => {
      const qw = words(f.q);
      const aw = new Set(words(f.a));
      // A word in the question counts double against a word that is only in the answer.
      const score = qw.filter((w) => want.has(w)).length * 2 + [...want].filter((w) => aw.has(w)).length;
      return { f, score };
    })
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.f);
}
