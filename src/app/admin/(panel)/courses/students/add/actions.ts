"use server";
import { refresh } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin";
import { addStudents, MAX_INVITES, parseInviteList, resendInvites, summarizeInvites } from "@/lib/data/course-invites";
import type { AddStudentsState } from "@/components/dash/AddStudentsForm";

// The invite is from the course's tutor, so students recognise the name.
async function courseAndTutor(courseId: string) {
  const { db } = await requireAdmin("courses");
  const { data } = await db.from("courses").select("id, title, instructor:profiles!courses_instructor_id_fkey(full_name)").eq("id", courseId).maybeSingle();
  return data ? { id: data.id, inviter: data.instructor?.full_name || "The Etivio team" } : null;
}

// Admin › Courses › Students › Add students: any course.
export async function adminAddStudents(_prev: AddStudentsState, fd: FormData): Promise<AddStudentsState> {
  const { admin } = await requireAdmin("courses");
  const course = await courseAndTutor(String(fd.get("course_id") ?? ""));
  if (!course) return { error: "Pick a course." };
  const { entries, bad } = parseInviteList(String(fd.get("list") ?? "").slice(0, 100_000));
  if (!entries.length) return { error: "Add at least one email address.", bad };
  if (entries.length > MAX_INVITES) return { error: `That's ${entries.length} people. Add up to ${MAX_INVITES} at a time.` };
  const notify = fd.get("notify") === "on";
  const note = String(fd.get("note") ?? "").trim().slice(0, 1000) || null;
  const r = await addStudents({ courseId: course.id, entries, invitedBy: admin.id, inviterName: course.inviter, note, notify });
  await audit(admin.id, "course.add_students", { type: "course", id: course.id }, { count: entries.length, enrolled: r.enrolled, invited: r.invited });
  refresh();
  return { ok: summarizeInvites(r, notify), bad };
}

export async function adminResendInvites(courseId: string): Promise<{ ok?: string; error?: string }> {
  const { admin } = await requireAdmin("courses");
  const course = await courseAndTutor(courseId);
  if (!course) return { error: "That course wasn't found." };
  const n = await resendInvites(course.id, course.inviter);
  await audit(admin.id, "course.resend_invites", { type: "course", id: course.id }, { count: n });
  refresh();
  return { ok: n ? `Sent the invite again to ${n} ${n === 1 ? "person" : "people"}.` : "Everyone invited has already joined." };
}
