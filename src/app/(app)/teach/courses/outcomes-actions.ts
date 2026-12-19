"use server";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { audit, requireAdmin } from "@/lib/admin";
import { isStaff } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { isOutcomeType } from "@/lib/data/course-outcomes";
import { parseVideo } from "@/app/(app)/highway/video";
import { moderate } from "@/lib/moderation";

// Course outcomes (migration 0091). Coaches add and remove them on their own courses, credited students say yes or no,
// and admins hide or remove any of them. Every write uses the service role after these checks.

type Result = { ok?: string; error?: string };
const str = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);
const UUID = /^[0-9a-f-]{36}$/i;
const R2 = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").replace(/\/$/, "");
const https = (u: string) => {
  try {
    return new URL(u).protocol === "https:";
  } catch {
    return false;
  }
};

// The course, when this person teaches it (or is staff).
async function ownCourse(courseId: string) {
  const user = await getCurrentUser();
  if (!UUID.test(courseId)) return null;
  const db = createAdminClient();
  const { data: course } = await db.from("courses").select("id, instructor_id").eq("id", courseId).maybeSingle();
  if (!course || (course.instructor_id !== user.id && !isStaff(user.roles))) return null;
  return { user, db, course };
}

export async function addOutcome(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await ownCourse(str(fd, "course_id", 40));
  if (!a) return { error: "You can add student work to your own courses only." };
  const kind = str(fd, "kind", 20);
  if (!isOutcomeType(kind)) return { error: "Pick what kind of work this is." };
  const title = str(fd, "title", 140);
  if (title.length < 2) return { error: "Give it a title." };
  const description = str(fd, "description", 1000);
  let images: string[] = [];
  let url = "";
  let quote = "";
  if (kind === "images") {
    images = String(fd.get("images") ?? "")
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => R2 && s.startsWith(`${R2}/`))
      .slice(0, 6);
    if (!images.length) return { error: "Upload at least one image." };
  } else if (kind === "link") {
    url = str(fd, "url", 1000);
    if (!https(url)) return { error: "Paste a full https:// link." };
  } else if (kind === "video") {
    url = str(fd, "url", 1000);
    const uploaded = R2 && url.startsWith(`${R2}/`);
    if (!uploaded && !parseVideo(url)) return { error: "Upload a video, or paste a YouTube, Vimeo or Loom link." };
  } else {
    quote = str(fd, "quote", 1500);
    if (quote.length < 10) return { error: "Write the testimonial in the student's words." };
  }
  // A credited student must be enrolled on the course, and says yes before it shows publicly.
  let studentId: string | null = null;
  const wanted = str(fd, "student_id", 40);
  if (wanted) {
    if (!UUID.test(wanted)) return { error: "Pick a student from the list." };
    const { data: enrolled } = await a.db.from("enrollments").select("user_id").eq("course_id", a.course.id).eq("user_id", wanted).maybeSingle();
    if (!enrolled) return { error: "That person isn't enrolled on this course." };
    studentId = wanted;
  }
  const mod = await moderate("course", a.user.id, [title, description, quote], `/teach/courses/${a.course.id}/outcomes`);
  if (mod.error) return { error: mod.error };
  const { error } = await a.db.from("course_outcomes").insert({
    course_id: a.course.id,
    added_by: a.user.id,
    student_id: studentId,
    kind,
    title,
    description,
    images,
    url,
    quote,
    consent: studentId ? "pending" : "given",
    hidden: mod.hold,
  });
  if (error) return { error: "Couldn't save it. Try again." };
  refresh();
  return { ok: studentId ? "Added. It shows on the course page once the student says yes." : mod.hold ? "Added. It shows once it has been checked." : "Added to the course page." };
}

export async function deleteOutcome(fd: FormData) {
  const a = await ownCourse(str(fd, "course_id", 40));
  const id = str(fd, "outcome_id", 40);
  if (!a || !UUID.test(id)) return;
  await a.db.from("course_outcomes").delete().eq("id", id).eq("course_id", a.course.id);
  refresh();
}

// The credited student says yes or no. They can change their mind at any time.
export async function setOutcomeConsent(fd: FormData) {
  const user = await getCurrentUser();
  const id = str(fd, "outcome_id", 40);
  const consent = str(fd, "consent", 10);
  if (!UUID.test(id) || (consent !== "given" && consent !== "declined")) return;
  await createAdminClient().from("course_outcomes").update({ consent, consent_at: new Date().toISOString() }).eq("id", id).eq("student_id", user.id);
  refresh();
}

// Admin > Courses > Student work.
export async function adminSetOutcomeHidden(fd: FormData) {
  const { admin, db } = await requireAdmin("content");
  const id = str(fd, "outcome_id", 40);
  if (!UUID.test(id)) return;
  const hidden = fd.get("hidden") === "1";
  await db.from("course_outcomes").update({ hidden }).eq("id", id);
  await audit(admin.id, hidden ? "outcome.hide" : "outcome.unhide", { type: "course_outcome", id }, {});
  refresh();
}

export async function adminRemoveOutcome(fd: FormData) {
  const { admin, db } = await requireAdmin("content");
  const id = str(fd, "outcome_id", 40);
  if (!UUID.test(id)) return;
  const { data } = await db.from("course_outcomes").delete().eq("id", id).select("title").maybeSingle();
  await audit(admin.id, "outcome.delete", { type: "course_outcome", id }, { title: data?.title ?? "" });
  refresh();
}
