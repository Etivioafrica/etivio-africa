"use server";
import { refresh } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin";
import { emailAdminMessage, emailTest } from "@/lib/email/notify";
import type { FormState } from "@/app/(app)/teach/actions";

export async function sendTestEmail(): Promise<FormState> {
  const { admin } = await requireAdmin("emails");
  const res = await emailTest(admin.email, admin.id);
  refresh();
  return res.ok ? { ok: `Test email sent to ${admin.email}. Check your inbox (and spam).` } : { error: res.error ?? "Couldn't send the test email." };
}

export type UserHit = { id: string; name: string; email: string; avatar: string | null };

// Live search for the recipient box: by name or email.
export async function searchUsersForEmail(q: string): Promise<UserHit[]> {
  const { db } = await requireAdmin("emails");
  const term = q.trim().slice(0, 80);
  if (term.length < 2) return [];
  const { data } = await db.rpc("admin_list_users", { p_search: term, p_limit: 8 });
  return (data ?? []).map((u) => ({ id: u.id, name: u.full_name || "", email: u.email, avatar: u.avatar_url || null }));
}

// A private email from the admin to one person (a learner, tutor or coach).
export async function sendDirectEmail(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin, db } = await requireAdmin("emails");
  const id = String(fd.get("id") ?? "").trim();
  const subject = String(fd.get("subject") ?? "").replace(/\s+/g, " ").trim().slice(0, 150);
  const body = String(fd.get("body") ?? "").trim().slice(0, 5000);
  if (!id) return { error: "Choose who to send it to." };
  if (subject.length < 3) return { error: "Write a subject (at least 3 characters)." };
  if (body.length < 10) return { error: "Write a message (at least 10 characters)." };
  const { data: target } = await db.from("profiles").select("id").eq("id", id).maybeSingle();
  if (!target) return { error: "That person wasn't found." };
  const res = await emailAdminMessage(id, { subject, body, sender: admin.name || "The Etivio team" });
  if (!res.ok) return { error: res.error ?? "Couldn't send the email." };
  await audit(admin.id, "user.email", { type: "user", id }, { subject });
  refresh();
  return { ok: "Email sent." };
}
