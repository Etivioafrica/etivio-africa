"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canTeach } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { renewAccess } from "@/lib/data/access";
import { emailEnrolled } from "@/lib/email/notify";
import type { EnrolmentCheck, EnrolState, FoundStudent } from "@/app/admin/(panel)/courses/enrollment/actions";

// Teach › Students › Enroll: a tutor enrols their offline students in their own courses. Access only, no payment.
// Students are found by exact email, never by name, so tutors can't browse other people's accounts.

const MAX = 50;

async function tutor() {
  const user = await getCurrentUser();
  if (!canTeach(user.roles)) redirect("/teach");
  return user;
}

async function ownCourse(userId: string, courseId: string) {
  const { data } = await createAdminClient().from("courses").select("id, title, price_minor, currency").eq("id", courseId).eq("instructor_id", userId).maybeSingle();
  return data;
}

export async function tutorFindByEmail(emails: string[]): Promise<{ found: FoundStudent[]; missing: string[] }> {
  await tutor();
  const db = createAdminClient();
  const wanted = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@")))].slice(0, MAX);
  const found: FoundStudent[] = [];
  const missing: string[] = [];
  await Promise.all(
    wanted.map(async (email) => {
      const { data } = await db.rpc("admin_list_users", { p_search: email, p_deleted: false, p_limit: 5 });
      const u = (data ?? []).find((r) => r.email.toLowerCase() === email);
      if (u) found.push({ id: u.id, name: u.full_name ?? "", email: u.email, avatar: u.avatar_url });
      else missing.push(email);
    }),
  );
  const order = new Map(wanted.map((e, i) => [e, i]));
  found.sort((a, b) => (order.get(a.email.toLowerCase()) ?? 0) - (order.get(b.email.toLowerCase()) ?? 0));
  return { found, missing };
}

export async function tutorCheckEnrolment(userId: string, courseId: string): Promise<EnrolmentCheck> {
  const user = await tutor();
  const course = await ownCourse(user.id, courseId);
  if (!course) return null;
  const { data: row } = await createAdminClient().from("enrollments").select("expires_at").eq("user_id", userId).eq("course_id", courseId).maybeSingle();
  return {
    enrolled: !!row,
    expired: !!row?.expires_at && new Date(row.expires_at) <= new Date(),
    priceMinor: course.price_minor,
    currency: course.currency,
    orders: [],
  };
}

export async function tutorEnrolStudents(_prev: EnrolState, fd: FormData): Promise<EnrolState> {
  const user = await tutor();
  const course = await ownCourse(user.id, String(fd.get("course_id") ?? ""));
  if (!course) return { error: "Pick one of your courses." };
  const userIds = [...new Set(fd.getAll("user_id").map((v) => String(v).trim()).filter(Boolean))];
  if (!userIds.length) return { error: "Add at least one student." };
  if (userIds.length > MAX) return { error: `That's ${userIds.length} students. Enrol up to ${MAX} at a time.` };
  const notify = fd.get("notify") === "on";
  const db = createAdminClient();

  const done: string[] = [];
  const errors: string[] = [];
  for (const id of userIds) {
    const { error } = await db.from("enrollments").insert({ user_id: id, course_id: course.id });
    if (error?.code === "23505") {
      const { data: row } = await db.from("enrollments").select("expires_at").eq("user_id", id).eq("course_id", course.id).maybeSingle();
      if (!row?.expires_at || new Date(row.expires_at) > new Date()) continue;
      await renewAccess(id, [course.id]);
    } else if (error) {
      errors.push(id);
      continue;
    }
    done.push(id);
    if (notify) after(() => emailEnrolled(id, course.id));
  }
  if (done.length) refresh();
  return {
    ok: done.length ? `${done.length} ${done.length === 1 ? "student now has" : "students now have"} ${course.title}.${notify ? " They've been emailed." : ""}` : undefined,
    error: errors.length ? `${errors.length} could not be enrolled. Try them again.` : undefined,
    done,
  };
}
