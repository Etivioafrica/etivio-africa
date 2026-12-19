import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// The learning loop (roadmap step 6): question -> course -> project, each one click from the others.
// Matching uses topics (Highway topics are course category names) first, then full-text search (migration 0088).

const STOP = new Set(["about", "what", "which", "where", "when", "with", "from", "that", "this", "have", "there", "their", "would", "could", "should", "best", "into", "your", "just", "want", "need", "guys", "hello", "please", "anyone", "learn", "learning", "know"]);

// "What language is best for hardware, python or c#?" -> "language or hardware or python"
export function keywords(text: string, max = 6) {
  const words = (text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []).filter((w) => !STOP.has(w));
  return [...new Set(words)].slice(0, max).join(" or ");
}

export type LoopCourse = { id: string; slug: string; title: string; cover: string | null; summary: string | null };
export type LoopQuestion = { id: string; body: string; answered: boolean; comments: number };
export type LoopProject = { id: string; title: string; members: number; max: number };

const C_COLS = "id, slug, title, cover_url, summary";
const toCourse = (c: { id: string; slug: string; title: string; cover_url: string | null; summary: string | null }): LoopCourse => ({ id: c.id, slug: c.slug, title: c.title, cover: c.cover_url, summary: c.summary });

// Courses that teach what a question or project is about.
export async function coursesFor({ topics = [], skills = [], text = "" }: { topics?: string[]; skills?: string[]; text?: string }, limit = 3): Promise<LoopCourse[]> {
  const db = createAdminClient();
  const out = new Map<string, LoopCourse>();
  if (topics.length) {
    const { data: cats } = await db.from("course_categories").select("id").in("name", topics);
    const ids = (cats ?? []).map((c) => c.id);
    if (ids.length) {
      const { data } = await db.from("courses").select(C_COLS).eq("status", "published").is("deleted_at", null).in("category_id", ids).order("published_at", { ascending: false }).limit(limit);
      for (const c of data ?? []) out.set(c.id, toCourse(c));
    }
  }
  if (skills.length && out.size < limit) {
    const { data } = await db.from("courses").select(C_COLS).eq("status", "published").is("deleted_at", null).overlaps("skills", skills).limit(limit);
    for (const c of data ?? []) if (out.size < limit) out.set(c.id, toCourse(c));
  }
  const q = keywords([text, ...skills].join(" "));
  if (q && out.size < limit) {
    const { data } = await db.from("courses").select(C_COLS).eq("status", "published").is("deleted_at", null).textSearch("search_tsv", q, { type: "websearch", config: "english" }).limit(limit);
    for (const c of data ?? []) if (out.size < limit) out.set(c.id, toCourse(c));
  }
  return [...out.values()];
}

// Highway questions about a course's subject.
export async function questionsFor(course: { category: string | null; title: string; skills: string[] }, limit = 4): Promise<LoopQuestion[]> {
  const db = createAdminClient();
  const cols = "id, body, accepted_comment_id, comment_count";
  const out = new Map<string, LoopQuestion>();
  const add = (rows: { id: string; body: string | null; accepted_comment_id: string | null; comment_count: number }[] | null) => {
    for (const p of rows ?? []) if (out.size < limit) out.set(p.id, { id: p.id, body: p.body ?? "", answered: !!p.accepted_comment_id, comments: p.comment_count });
  };
  if (course.category) {
    const { data } = await db.from("campus_posts").select(cols).eq("kind", "question").eq("hidden", false).contains("topics", [course.category]).order("created_at", { ascending: false }).limit(limit);
    add(data);
  }
  const q = keywords([course.title, ...course.skills].join(" "));
  if (q && out.size < limit) {
    const { data } = await db.from("campus_posts").select(cols).eq("kind", "question").eq("hidden", false).textSearch("search_tsv", q, { type: "websearch", config: "english" }).order("created_at", { ascending: false }).limit(limit);
    add(data);
  }
  return [...out.values()];
}

// Open projects linked to a course or asking for its skills.
export async function projectsFor(course: { id: string; skills: string[] }, limit = 3): Promise<LoopProject[]> {
  const db = createAdminClient();
  let q = db.from("campus_teams").select("id, title, max_members").eq("status", "open").eq("hidden", false).order("created_at", { ascending: false }).limit(limit);
  q = course.skills.length ? q.or(`course_id.eq.${course.id},skills.ov.{${course.skills.map((s) => `"${s.replace(/["\\{}]/g, "")}"`).join(",")}}`) : q.eq("course_id", course.id);
  const { data } = await q;
  const rows = data ?? [];
  if (!rows.length) return [];
  const { data: members } = await db.from("campus_team_members").select("team_id").eq("status", "active").in("team_id", rows.map((r) => r.id));
  const count = new Map<string, number>();
  for (const m of members ?? []) count.set(m.team_id, (count.get(m.team_id) ?? 0) + 1);
  return rows.map((r) => ({ id: r.id, title: r.title, members: count.get(r.id) ?? 0, max: r.max_members }));
}

export type Contributions = {
  accepted: { postId: string; question: string; at: string }[];
  projects: { id: string; title: string; role: string; contribution: string; at: string | null }[];
};

// Evidence of useful work for a profile: accepted answers and published projects the person helped make.
export async function contributionsOf(userId: string): Promise<Contributions> {
  const db = createAdminClient();
  const [{ data: mine }, { data: memberships }] = await Promise.all([
    db.from("campus_comments").select("id, post_id, created_at").eq("author_id", userId).eq("hidden", false).order("created_at", { ascending: false }).limit(500),
    db.from("campus_team_members").select("team_id, role, contribution").eq("user_id", userId).in("status", ["active", "left"]),
  ]);
  const commentIds = (mine ?? []).map((c) => c.id);
  const [{ data: posts }, { data: teams }] = await Promise.all([
    commentIds.length ? db.from("campus_posts").select("id, body, accepted_comment_id").eq("hidden", false).in("accepted_comment_id", commentIds.slice(0, 300)) : Promise.resolve({ data: [] as { id: string; body: string | null; accepted_comment_id: string | null }[] }),
    (memberships ?? []).length ? db.from("campus_teams").select("id, title, published_at").eq("status", "published").eq("hidden", false).in("id", (memberships ?? []).map((m) => m.team_id)) : Promise.resolve({ data: [] as { id: string; title: string; published_at: string | null }[] }),
  ]);
  const when = new Map((mine ?? []).map((c) => [c.id, c.created_at]));
  const role = new Map((memberships ?? []).map((m) => [m.team_id, m]));
  return {
    accepted: (posts ?? []).map((p) => ({ postId: p.id, question: (p.body ?? "").slice(0, 140), at: when.get(p.accepted_comment_id ?? "") ?? "" })).slice(0, 10),
    projects: (teams ?? []).map((t) => ({ id: t.id, title: t.title, role: role.get(t.id)?.role ?? "member", contribution: role.get(t.id)?.contribution ?? "", at: t.published_at })),
  };
}
