import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { renewAccess } from "@/lib/data/access";
import { accountIdByEmail } from "@/lib/data/guest";
import { emailEnrolled } from "@/lib/email/notify";
import { sendBatch, siteUrl, type Mail } from "@/lib/email/send";
import { courseInviteEmail } from "@/lib/email/templates";

// Adding students to a course by email (migration 0077), e.g. people a tutor taught offline. People who already have an
// Etivio account are enrolled at once. Everyone else is saved as an invite and emailed a sign-up link; when they
// confirm that address, the database enrolls them (claim_invites_on_confirm). No account is made on their behalf.

export const MAX_INVITES = 500;
const EMAIL = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

export type InviteEntry = { email: string; name: string | null };

// Reads a pasted list or a CSV: one person per line, as "email", "Name, email", "email, Name" or a spreadsheet row.
// Anything else on the line that isn't the email is taken as their name.
export function parseInviteList(text: string): { entries: InviteEntry[]; bad: string[] } {
  const seen = new Map<string, InviteEntry>();
  const bad: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(EMAIL);
    if (!m) {
      // A header row ("name,email") isn't a mistake.
      if (!/^(full\s*)?name|^email/i.test(line)) bad.push(line.slice(0, 80));
      continue;
    }
    const email = m[0].toLowerCase();
    const rest = line
      .replace(m[0], " ")
      .replace(/[<>"]/g, " ")
      .split(/[,;\t|]+/)
      .map((p) => p.trim())
      .filter((p) => p && !EMAIL.test(p) && !/^\+?[\d\s()-]{6,}$/.test(p));
    const name = rest[0]?.slice(0, 80) || null;
    if (!seen.has(email)) seen.set(email, { email, name });
  }
  return { entries: [...seen.values()], bad };
}

export type InviteResult = { enrolled: number; already: number; invited: number; reinvited: number; failed: string[] };

// Turns the counts into one plain sentence for the person who pressed Add.
export function summarizeInvites(r: InviteResult, notify: boolean) {
  const parts: string[] = [];
  if (r.enrolled) parts.push(`${r.enrolled} already on Etivio ${r.enrolled === 1 ? "was" : "were"} enrolled${notify ? " and emailed" : ""}`);
  if (r.invited) parts.push(`${r.invited} ${r.invited === 1 ? "was" : "were"} ${notify ? "emailed an invite to sign up" : "added and will be enrolled when they sign up"}`);
  if (r.reinvited) parts.push(`${r.reinvited} invited before ${r.reinvited === 1 ? "was" : "were"} emailed again`);
  if (r.already) parts.push(`${r.already} ${r.already === 1 ? "was" : "were"} already in the course`);
  if (r.failed.length) parts.push(`${r.failed.length} couldn't be added (${r.failed.slice(0, 3).join(", ")}${r.failed.length > 3 ? "…" : ""})`);
  return parts.length ? `${parts.join(". ")}.` : "Nothing changed.";
}

// Adds everyone in `entries` to the course. `notify` sends the emails: "You're enrolled" to people with an account, the
// sign-up invite to everyone else. Invites already sent are only emailed again when `notify` is on.
export async function addStudents({
  courseId,
  entries,
  invitedBy,
  inviterName,
  note,
  notify,
}: {
  courseId: string;
  entries: InviteEntry[];
  invitedBy: string;
  inviterName: string;
  note: string | null;
  notify: boolean;
}): Promise<InviteResult> {
  const db = createAdminClient();
  const { data: course } = await db.from("courses").select("id, title").eq("id", courseId).maybeSingle();
  if (!course) throw new Error("course not found");
  const res: InviteResult = { enrolled: 0, already: 0, invited: 0, reinvited: 0, failed: [] };

  // Who already has an account, 20 lookups at a time.
  const ids = new Map<string, string | null>();
  for (let i = 0; i < entries.length; i += 20) {
    const chunk = entries.slice(i, i + 20);
    const found = await Promise.all(chunk.map((e) => accountIdByEmail(e.email).catch(() => null)));
    chunk.forEach((e, k) => ids.set(e.email, found[k]));
  }

  const members = entries.filter((e) => ids.get(e.email));
  const strangers = entries.filter((e) => !ids.get(e.email));

  // People with accounts: enroll now (or give a fresh period if their access had ended).
  const newlyEnrolled: string[] = [];
  if (members.length) {
    const userIds = members.map((e) => ids.get(e.email)!);
    const { data: existing } = await db.from("enrollments").select("user_id, expires_at").eq("course_id", courseId).in("user_id", userIds);
    const have = new Map((existing ?? []).map((r) => [r.user_id, r.expires_at]));
    const fresh = userIds.filter((id) => !have.has(id));
    const lapsed = userIds.filter((id) => have.has(id) && have.get(id) && new Date(have.get(id)!) <= new Date());
    res.already = userIds.length - fresh.length - lapsed.length;
    if (fresh.length) {
      const { error } = await db.from("enrollments").upsert(
        fresh.map((user_id) => ({ user_id, course_id: courseId })),
        { onConflict: "user_id,course_id", ignoreDuplicates: true },
      );
      if (error) res.failed.push(...members.filter((e) => fresh.includes(ids.get(e.email)!)).map((e) => e.email));
      else newlyEnrolled.push(...fresh);
    }
    for (const id of lapsed) {
      await renewAccess(id, [courseId]).then(
        () => newlyEnrolled.push(id),
        () => res.failed.push(members.find((e) => ids.get(e.email) === id)!.email),
      );
    }
    res.enrolled = newlyEnrolled.length;
    // Keep a record that they were added, already claimed.
    const now = new Date().toISOString();
    await db.from("course_invites").upsert(
      members.map((e) => ({ course_id: courseId, email: e.email, name: e.name, invited_by: invitedBy, claimed_at: now, claimed_by: ids.get(e.email)! })),
      { onConflict: "course_id,email", ignoreDuplicates: true },
    );
  }

  // Everyone else: save the invite (keeping any earlier one), then email those not yet emailed, or everyone if asked.
  const toEmail: InviteEntry[] = [];
  if (strangers.length) {
    const { data: prior } = await db.from("course_invites").select("email, emailed_at, claimed_at").eq("course_id", courseId).in("email", strangers.map((e) => e.email));
    const before = new Map((prior ?? []).map((r) => [r.email, r]));
    const add = strangers.filter((e) => !before.has(e.email));
    if (add.length) {
      const { error } = await db.from("course_invites").insert(add.map((e) => ({ course_id: courseId, email: e.email, name: e.name, invited_by: invitedBy })));
      if (error) res.failed.push(...add.map((e) => e.email));
      else res.invited = add.length;
    }
    for (const e of strangers) {
      const p = before.get(e.email);
      if (p?.claimed_at) continue;
      if (!p) {
        if (!res.failed.includes(e.email)) toEmail.push(e);
      } else {
        res.reinvited += 1;
        toEmail.push(e);
      }
    }
  }

  if (notify) {
    const signupUrl = (email: string) => `${siteUrl()}/signup?email=${encodeURIComponent(email)}&next=${encodeURIComponent(`/learn/course/${courseId}`)}`;
    const mails: Mail[] = toEmail.map((e) => ({
      to: e.email,
      kind: "course_invite",
      ref: courseId,
      ...courseInviteEmail({ name: e.name?.split(/\s+/)[0] ?? null, course: course.title, inviter: inviterName, note, signupUrl: signupUrl(e.email) }),
    }));
    await sendBatch(mails);
    if (toEmail.length) {
      const now = new Date().toISOString();
      const { data: rows } = await db.from("course_invites").select("id, emails_sent").eq("course_id", courseId).in("email", toEmail.map((e) => e.email));
      await Promise.all((rows ?? []).map((r) => db.from("course_invites").update({ emailed_at: now, emails_sent: r.emails_sent + 1 }).eq("id", r.id)));
    }
    for (const id of newlyEnrolled) await emailEnrolled(id, courseId).catch(() => {});
  } else {
    // Without emails nobody new was re-sent anything.
    res.reinvited = 0;
  }
  return res;
}

// Sends the sign-up email again to everyone on this course who hasn't joined yet.
export async function resendInvites(courseId: string, inviterName: string): Promise<number> {
  const db = createAdminClient();
  const [{ data: course }, { data: open }] = await Promise.all([
    db.from("courses").select("title").eq("id", courseId).maybeSingle(),
    db.from("course_invites").select("id, email, name, emails_sent").eq("course_id", courseId).is("claimed_at", null).limit(MAX_INVITES),
  ]);
  if (!course || !open?.length) return 0;
  const next = encodeURIComponent(`/learn/course/${courseId}`);
  await sendBatch(
    open.map((r) => ({
      to: r.email,
      kind: "course_invite",
      ref: courseId,
      ...courseInviteEmail({
        name: r.name?.split(/\s+/)[0] ?? null,
        course: course.title,
        inviter: inviterName,
        note: null,
        signupUrl: `${siteUrl()}/signup?email=${encodeURIComponent(r.email)}&next=${next}`,
      }),
    })),
  );
  const now = new Date().toISOString();
  await Promise.all(open.map((r) => db.from("course_invites").update({ emailed_at: now, emails_sent: r.emails_sent + 1 }).eq("id", r.id)));
  return open.length;
}

export type InviteRow = { id: string; email: string; name: string | null; created_at: string; emailed_at: string | null; emails_sent: number; claimed_at: string | null; course_id: string };

export async function listInvites(courseIds: string[]): Promise<InviteRow[]> {
  if (!courseIds.length) return [];
  const { data } = await createAdminClient()
    .from("course_invites")
    .select("id, email, name, created_at, emailed_at, emails_sent, claimed_at, course_id")
    .in("course_id", courseIds)
    .order("created_at", { ascending: false })
    .limit(2000);
  return data ?? [];
}
