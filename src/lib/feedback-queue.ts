"use client";
// Keeps feedback written without a connection on the device and sends it when the connection is back.
import type { FeedbackInput } from "@/lib/feedback";

const KEY = "etivio-feedback-queue";
type Queued = Omit<FeedbackInput, "clientId"> & { clientId: string };

const read = (): Queued[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.slice(0, 20) : [];
  } catch {
    return [];
  }
};
const write = (q: Queued[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(q.slice(0, 20)));
  } catch {
    // Storage full or blocked: nothing more to do.
  }
};

export const newClientId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).slice(0, 64);
export const queuedCount = () => read().length;

async function post(item: Queued) {
  const res = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item) });
  return res;
}

// Sends now; if there's no connection or the server is down, keeps it for later. A refusal (bad input, too many
// sends) is not kept, since retrying would only fail again.
export async function submitFeedback(item: Omit<FeedbackInput, "clientId">): Promise<{ status: "sent" | "queued" | "error"; error?: string }> {
  const q: Queued = { ...item, clientId: newClientId() };
  try {
    const res = await post(q);
    if (res.ok) return { status: "sent" };
    if (res.status >= 500) throw new Error("server");
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    return { status: "error", error: j.error ?? "That couldn't be sent." };
  } catch {
    write([...read(), q]);
    return { status: "queued" };
  }
}

// Called when the page loads and whenever the connection returns.
export async function flushFeedbackQueue(): Promise<number> {
  let sent = 0;
  const left: Queued[] = [];
  for (const item of read()) {
    try {
      const res = await post(item);
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) sent += res.ok ? 1 : 0;
      else left.push(item);
    } catch {
      left.push(item);
    }
  }
  write(left);
  return sent;
}
