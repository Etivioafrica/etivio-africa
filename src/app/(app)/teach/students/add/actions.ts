"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canTeach } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { addStudents, MAX_INVITES, parseInviteList, resendInvites, summarizeInvites } from "@/lib/data/course-invites";

export type AddStudentsState = { ok?: string; error?: string; bad?: string[] } | null;

// Teach › Students › Add students. Only for the tutor's own courses.
export async function addStudentsToMyCourse(_prev: AddStudentsState, fd: FormData): Promise<AddStudentsState> {
  const user = await getCurrentUser();
  if (!canTeach(user.roles)) redirect("/teach");
  const courseId = String(fd.get("course_id") ?? "");
  const { data: course } = await createAdminClient().from("courses").select("id").eq("id", courseId).eq("instructor_id", user.id).maybeSingle();
  if (!course) return { error: "Pick one of your courses." };
  const { entries, bad } = parseInviteList(String(fd.get("list") ?? "").slice(0, 100_000));
  if (!entries.length) return { error: "Add at least one email address.", bad };
  if (entries.length > MAX_INVITES) return { error: `That's ${entries.length} people. Add up to ${MAX_INVITES} at a time.` };
  const notify = fd.get("notify") === "on";
  const note = String(fd.get("note") ?? "").trim().slice(0, 1000) || null;
  const r = await addStudents({ courseId, entries, invitedBy: user.id, inviterName: user.name || "Your tutor", note, notify });
  refresh();
  return { ok: summarizeInvites(r, notify), bad };
}

export async function resendMyInvites(courseId: string): Promise<{ ok?: string; error?: string }> {
  const user = await getCurrentUser();
  if (!canTeach(user.roles)) redirect("/teach");
  const { data: course } = await createAdminClient().from("courses").select("id").eq("id", courseId).eq("instructor_id", user.id).maybeSingle();
  if (!course) return { error: "That course wasn't found." };
  const n = await resendInvites(courseId, user.name || "Your tutor");
  refresh();
  return { ok: n ? `Sent the invite again to ${n} ${n === 1 ? "person" : "people"}.` : "Everyone you invited has already joined." };
}
