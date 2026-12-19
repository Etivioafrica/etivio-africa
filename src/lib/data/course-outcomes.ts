import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Course outcomes (migration 0091): what students built on a course, added by its coach or tutor.

export const OUTCOME_TYPES = [
  { value: "images", label: "Images" },
  { value: "link", label: "Link" },
  { value: "video", label: "Video" },
  { value: "testimonial", label: "Testimonial" },
] as const;
export type OutcomeType = (typeof OUTCOME_TYPES)[number]["value"];
export const isOutcomeType = (v: string): v is OutcomeType => OUTCOME_TYPES.some((t) => t.value === v);

export type CourseOutcome = {
  id: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  kind: OutcomeType;
  title: string;
  description: string;
  images: string[];
  url: string;
  quote: string;
  student: { id: string; name: string; username: string | null; avatar: string | null } | null;
  consent: "pending" | "given" | "declined";
  hidden: boolean;
  createdAt: string;
};

const COLS = "id, course_id, kind, title, description, images, url, quote, student_id, consent, hidden, created_at, course:courses(title, slug)";

type Row = { id: string; course_id: string; kind: string; title: string; description: string; images: string[]; url: string; quote: string; student_id: string | null; consent: string; hidden: boolean; created_at: string; course: { title: string; slug: string } | null };

async function toOutcomes(rows: Row[]): Promise<CourseOutcome[]> {
  const ids = [...new Set(rows.map((r) => r.student_id).filter(Boolean))] as string[];
  const { data: people } = ids.length ? await createAdminClient().from("profiles").select("id, full_name, username, avatar_url, profile_public").in("id", ids) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  return rows.map((r) => {
    const p = r.student_id ? who.get(r.student_id) : null;
    return {
      id: r.id,
      courseId: r.course_id,
      courseTitle: r.course?.title ?? "Course",
      courseSlug: r.course?.slug ?? "",
      kind: (isOutcomeType(r.kind) ? r.kind : "link") as OutcomeType,
      title: r.title,
      description: r.description,
      images: r.images ?? [],
      url: r.url,
      quote: r.quote,
      student: p ? { id: p.id, name: p.full_name || "Student", username: p.profile_public ? p.username : null, avatar: p.avatar_url } : null,
      consent: r.consent as CourseOutcome["consent"],
      hidden: r.hidden,
      createdAt: r.created_at,
    };
  });
}

// What the public sees on a course page: not hidden, and consented to when a student is credited.
export async function publicOutcomes(courseId: string, limit = 12) {
  const { data } = await createAdminClient().from("course_outcomes").select(COLS).eq("course_id", courseId).eq("hidden", false).eq("consent", "given").order("created_at", { ascending: false }).limit(limit);
  return toOutcomes((data ?? []) as Row[]);
}

// For a coach's public profile: student work from the courses they teach.
export async function coachOutcomes(instructorId: string, limit = 24) {
  const db = createAdminClient();
  const { data: courses } = await db.from("courses").select("id").eq("instructor_id", instructorId).eq("status", "published").is("deleted_at", null);
  const ids = (courses ?? []).map((c) => c.id);
  if (!ids.length) return [];
  const { data } = await db.from("course_outcomes").select(COLS).in("course_id", ids).eq("hidden", false).eq("consent", "given").order("created_at", { ascending: false }).limit(limit);
  return toOutcomes((data ?? []) as Row[]);
}

// Everything on one course, for its coach (pending and declined included).
export async function courseOutcomesForCoach(courseId: string) {
  const { data } = await createAdminClient().from("course_outcomes").select(COLS).eq("course_id", courseId).order("created_at", { ascending: false });
  return toOutcomes((data ?? []) as Row[]);
}

// Work a student is credited on, for their consent page.
export async function outcomesCrediting(studentId: string) {
  const { data } = await createAdminClient().from("course_outcomes").select(COLS).eq("student_id", studentId).order("created_at", { ascending: false });
  return toOutcomes((data ?? []) as Row[]);
}

export async function adminOutcomes(show: "all" | "hidden" | "pending" = "all", limit = 200) {
  let q = createAdminClient().from("course_outcomes").select(COLS).order("created_at", { ascending: false }).limit(limit);
  if (show === "hidden") q = q.eq("hidden", true);
  if (show === "pending") q = q.eq("consent", "pending");
  const { data } = await q;
  return toOutcomes((data ?? []) as Row[]);
}

// Students enrolled on a course, so the coach can credit one.
export async function courseStudents(courseId: string) {
  const db = createAdminClient();
  const { data: rows } = await db.from("enrollments").select("user_id").eq("course_id", courseId).limit(1000);
  const ids = (rows ?? []).map((r) => r.user_id);
  if (!ids.length) return [];
  const { data } = await db.from("profiles").select("id, full_name, username").in("id", ids).is("deleted_at", null).order("full_name");
  return (data ?? []).map((p) => ({ id: p.id, name: p.full_name || (p.username ? `@${p.username}` : "Student") }));
}
