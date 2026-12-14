"use server";
import { refresh } from "next/cache";
import { after } from "next/server";
import { audit, requireAdmin } from "@/lib/admin";
import { everyone, type Recipient } from "@/lib/email/recipients";
import { sendBatch, sendEmail, type Mail } from "@/lib/email/send";
import { broadcastEmail } from "@/lib/email/templates";
import { parseInviteList } from "@/lib/data/course-invites";

// Admin › Emails › Send to a group. Accounts that are suspended, deleted, or have turned off course and platform
// updates in their notification settings are left out; pasted addresses and pending invites are sent as given.

export type Audience = "everyone" | "students" | "tutors" | "course" | "invited" | "list";
type Target = { to: string; name: string | null; userId: string | null };
export type BroadcastState = { ok?: string; error?: string; count?: number } | null;

const MAX_LIST = 5000;

async function resolve(db: Awaited<ReturnType<typeof requireAdmin>>["db"], audience: Audience, courseId: string, list: string): Promise<{ targets: Target[]; label: string } | { error: string }> {
  const fromRecipients = (rs: Recipient[]) => rs.map((r) => ({ to: r.email, name: r.name, userId: r.userId }));
  if (audience === "list") {
    const { entries } = parseInviteList(list.slice(0, 300_000));
    if (!entries.length) return { error: "Paste at least one email address." };
    if (entries.length > MAX_LIST) return { error: `That's ${entries.length} addresses. Send to ${MAX_LIST} at most at a time.` };
    return { targets: entries.map((e) => ({ to: e.email, name: e.name?.split(/\s+/)[0] ?? null, userId: null })), label: `${entries.length} pasted ${entries.length === 1 ? "address" : "addresses"}` };
  }
  if (audience === "invited") {
    let q = db.from("course_invites").select("email, name").is("claimed_at", null).limit(MAX_LIST);
    if (courseId) q = q.eq("course_id", courseId);
    const { data } = await q;
    const seen = new Map<string, Target>();
    for (const r of data ?? []) if (!seen.has(r.email)) seen.set(r.email, { to: r.email, name: r.name?.split(/\s+/)[0] ?? null, userId: null });
    return { targets: [...seen.values()], label: courseId ? "Invited to the course, not joined yet" : "Invited to a course, not joined yet" };
  }
  const people = await everyone("course_updates");
  if (audience === "everyone") return { targets: fromRecipients(people), label: "Everyone" };
  if (audience === "tutors") {
    const { data } = await db.from("user_roles").select("user_id").eq("role", "tutor");
    const ids = new Set((data ?? []).map((r) => r.user_id));
    return { targets: fromRecipients(people.filter((p) => ids.has(p.userId))), label: "Tutors" };
  }
  if (audience === "students") {
    const ids = new Set<string>();
    for (let from = 0; from < 200_000; from += 1000) {
      const { data } = await db.from("enrollments").select("user_id").range(from, from + 999);
      for (const r of data ?? []) ids.add(r.user_id);
      if ((data ?? []).length < 1000) break;
    }
    return { targets: fromRecipients(people.filter((p) => ids.has(p.userId))), label: "Students enrolled in a course" };
  }
  if (audience === "course") {
    if (!courseId) return { error: "Pick a course." };
    const [{ data: course }, { data: rows }] = await Promise.all([
      db.from("courses").select("title").eq("id", courseId).maybeSingle(),
      db.from("enrollments").select("user_id").eq("course_id", courseId),
    ]);
    if (!course) return { error: "That course wasn't found." };
    const ids = new Set((rows ?? []).map((r) => r.user_id));
    return { targets: fromRecipients(people.filter((p) => ids.has(p.userId))), label: `Students of ${course.title}` };
  }
  return { error: "Choose who to send it to." };
}

function read(fd: FormData) {
  const audience = String(fd.get("audience") ?? "") as Audience;
  const courseId = String(fd.get("course_id") ?? "").trim();
  const list = String(fd.get("list") ?? "");
  const subject = String(fd.get("subject") ?? "").replace(/\s+/g, " ").trim().slice(0, 150);
  const body = String(fd.get("body") ?? "").trim().slice(0, 8000);
  const ctaLabel = String(fd.get("cta_label") ?? "").trim().slice(0, 40) || null;
  const rawUrl = String(fd.get("cta_url") ?? "").trim().slice(0, 500);
  const ctaUrl = rawUrl ? (/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl.replace(/^\/+/, "")}`) : null;
  return { audience, courseId, list, subject, body, ctaLabel, ctaUrl };
}

function check(f: ReturnType<typeof read>) {
  if (f.subject.length < 3) return "Write a subject (at least 3 characters).";
  if (f.body.length < 10) return "Write a message (at least 10 characters).";
  if ((f.ctaLabel && !f.ctaUrl) || (!f.ctaLabel && f.ctaUrl)) return "A button needs both a label and a link, or leave both empty.";
  return null;
}

// How many people the current choice reaches, shown before sending.
export async function countAudience(audience: Audience, courseId: string, list: string): Promise<{ count?: number; label?: string; error?: string }> {
  const { db } = await requireAdmin("emails");
  const r = await resolve(db, audience, courseId, list);
  return "error" in r ? { error: r.error } : { count: r.targets.length, label: r.label };
}

// Sends one copy to the admin, so they can see it in a real inbox before it goes to everyone.
export async function sendBroadcastTest(_prev: BroadcastState, fd: FormData): Promise<BroadcastState> {
  const { admin } = await requireAdmin("emails");
  const f = read(fd);
  const problem = check(f);
  if (problem) return { error: problem };
  const email = broadcastEmail({ name: admin.name?.split(/\s+/)[0] || null, subject: `[Test] ${f.subject}`, body: f.body, ctaLabel: f.ctaLabel, ctaUrl: f.ctaUrl });
  const res = await sendEmail({ to: admin.email, userId: admin.id, kind: "test", ...email });
  return res.ok ? { ok: `Test sent to ${admin.email}.` } : { error: res.error ?? "Couldn't send the test." };
}

export async function sendBroadcast(_prev: BroadcastState, fd: FormData): Promise<BroadcastState> {
  const { admin, db } = await requireAdmin("emails");
  const f = read(fd);
  const problem = check(f);
  if (problem) return { error: problem };
  const r = await resolve(db, f.audience, f.courseId, f.list);
  if ("error" in r) return { error: r.error };
  if (!r.targets.length) return { error: "Nobody is in that group yet, so nothing was sent." };

  const { data: row } = await db
    .from("email_broadcasts")
    .insert({ sent_by: admin.id, audience: f.audience === "course" || f.audience === "invited" ? `${f.audience}:${f.courseId}` : f.audience, audience_label: r.label, subject: f.subject, body: f.body, recipients: r.targets.length })
    .select("id")
    .single();
  const mails: Mail[] = r.targets.map((t) => ({
    to: t.to,
    userId: t.userId,
    kind: "broadcast",
    ref: row?.id ?? null,
    bulk: !!t.userId,
    ...broadcastEmail({ name: t.name, subject: f.subject, body: f.body, ctaLabel: f.ctaLabel, ctaUrl: f.ctaUrl }),
  }));
  // Sent after the response, so a big group doesn't keep the admin waiting. Each email's result lands in email_log.
  after(() => sendBatch(mails));
  await audit(admin.id, "email.broadcast", { type: "email_broadcast", id: row?.id ?? "" }, { audience: r.label, count: r.targets.length, subject: f.subject });
  refresh();
  return { ok: `Sending to ${r.targets.length} ${r.targets.length === 1 ? "person" : "people"}. Each one shows in the log on the Emails page as it goes out.`, count: r.targets.length };
}
