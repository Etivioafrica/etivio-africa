import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Platform-wide search (roadmap step 4). Postgres full-text search over the search_tsv
// columns from migration 0088. Only public content is returned.

export const SEARCH_TYPES = [
  { key: "highway", label: "Highway" },
  { key: "course", label: "Courses" },
  { key: "product", label: "Products" },
  { key: "community", label: "Communities" },
  { key: "project", label: "Projects" },
  { key: "case", label: "Case studies" },
  { key: "blog", label: "Blog" },
  { key: "person", label: "People" },
] as const;
export type SearchType = (typeof SEARCH_TYPES)[number]["key"];
export const isSearchType = (v: unknown): v is SearchType => SEARCH_TYPES.some((t) => t.key === v);

export const SEARCH_DATES = [
  { key: "week", label: "Past week", days: 7 },
  { key: "month", label: "Past month", days: 30 },
  { key: "year", label: "Past year", days: 365 },
] as const;

export type SearchFilters = { type?: SearchType; topic?: string; country?: string; since?: string };

export type SearchHit = {
  type: SearchType;
  id: string;
  title: string;
  snippet: string;
  href: string;
  date: string | null;
  source: string;
  image: string | null;
};

const PER_TYPE = 8;
const TS = { type: "websearch" as const, config: "english" };
const SIMPLE = { type: "websearch" as const, config: "simple" };

function snip(text: string | null | undefined, q: string, len = 180) {
  const t = (text ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (t.length <= len) return t;
  const word = q.split(/\s+/).find((w) => w.length > 2)?.toLowerCase();
  const at = word ? t.toLowerCase().indexOf(word) : -1;
  const start = at > 60 ? at - 60 : 0;
  return (start ? "..." : "") + t.slice(start, start + len).trim() + "...";
}

type Name = { full_name: string | null; username: string | null } | null;
const who = (p: Name) => p?.full_name || (p?.username ? `@${p.username}` : "Etivio member");

export async function searchAll(q: string, f: SearchFilters, viewerId: string): Promise<SearchHit[]> {
  const db = createAdminClient();
  const want = (t: SearchType) => !f.type || f.type === t;
  // Topic and country only exist on some types: a filter hides the types that cannot match it.
  const topicOk = (t: SearchType) => !f.topic || t === "highway" || t === "community" || t === "course";
  const countryOk = (t: SearchType) => !f.country || t === "highway" || t === "person" || t === "case";
  const run = (t: SearchType) => want(t) && topicOk(t) && countryOk(t);

  let categoryId: string | null = null;
  if (f.topic && run("course")) {
    const { data } = await db.from("course_categories").select("id").eq("name", f.topic).maybeSingle();
    categoryId = data?.id ?? null;
  }

  const jobs: Promise<SearchHit[]>[] = [];

  if (run("highway")) {
    jobs.push(
      (async () => {
        let posts = db
          .from("campus_posts")
          .select("id, body, created_at, image_url, author:profiles!campus_posts_author_id_fkey(full_name, username)")
          .textSearch("search_tsv", q, TS)
          .eq("hidden", false)
          .is("repost_of", null)
          .order("created_at", { ascending: false })
          .limit(PER_TYPE);
        if (f.topic) posts = posts.contains("topics", [f.topic]);
        if (f.country) posts = posts.eq("country", f.country);
        if (f.since) posts = posts.gte("created_at", f.since);
        const hits: SearchHit[] = ((await posts).data ?? []).map((p) => ({
          type: "highway",
          id: p.id,
          title: snip(p.body, q, 90) || "Highway post",
          snippet: snip(p.body, q),
          href: `/highway/${p.id}`,
          date: p.created_at,
          source: who(p.author as Name),
          image: p.image_url,
        }));
        if (f.topic || f.country) return hits;
        let answers = db
          .from("campus_comments")
          .select("id, post_id, body, created_at, author:profiles!campus_comments_author_id_fkey(full_name, username), post:campus_posts!campus_comments_post_id_fkey(body, hidden)")
          .textSearch("search_tsv", q, TS)
          .eq("hidden", false)
          .order("created_at", { ascending: false })
          .limit(PER_TYPE);
        if (f.since) answers = answers.gte("created_at", f.since);
        const seen = new Set(hits.map((h) => h.id));
        for (const c of (await answers).data ?? []) {
          const post = c.post as { body: string | null; hidden: boolean } | null;
          if (!post || post.hidden || seen.has(c.post_id)) continue;
          seen.add(c.post_id);
          hits.push({
            type: "highway",
            id: c.post_id,
            title: `Reply on: ${snip(post.body, q, 70) || "Highway post"}`,
            snippet: snip(c.body, q),
            href: `/highway/${c.post_id}`,
            date: c.created_at,
            source: who(c.author as Name),
            image: null,
          });
        }
        return hits;
      })(),
    );
  }

  if (run("course") && !(f.topic && !categoryId)) {
    jobs.push(
      (async () => {
        let r = db
          .from("courses")
          .select("id, slug, title, summary, cover_url, published_at, instructor:profiles!courses_instructor_id_fkey(full_name, username)")
          .textSearch("search_tsv", q, TS)
          .eq("status", "published")
          .is("deleted_at", null)
          .limit(PER_TYPE);
        if (categoryId) r = r.eq("category_id", categoryId);
        if (f.since) r = r.gte("published_at", f.since);
        return ((await r).data ?? []).map((c) => ({
          type: "course" as const,
          id: c.id,
          title: c.title,
          snippet: snip(c.summary, q),
          href: `/courses/${c.slug}`,
          date: c.published_at,
          source: who(c.instructor as Name),
          image: c.cover_url,
        }));
      })(),
    );
  }

  if (run("product")) {
    jobs.push(
      (async () => {
        let r = db
          .from("products")
          .select("id, slug, title, summary, cover_url, published_at, creator:profiles!products_creator_id_fkey(full_name, username)")
          .textSearch("search_tsv", q, TS)
          .eq("status", "published")
          .limit(PER_TYPE);
        if (f.since) r = r.gte("published_at", f.since);
        return ((await r).data ?? []).map((p) => ({
          type: "product" as const,
          id: p.id,
          title: p.title,
          snippet: snip(p.summary, q),
          href: `/products/${p.slug}`,
          date: p.published_at,
          source: who(p.creator as Name),
          image: p.cover_url,
        }));
      })(),
    );
  }

  if (run("community")) {
    jobs.push(
      (async () => {
        let r = db
          .from("communities")
          .select("id, slug, name, description, cover_url, created_at, join_mode")
          .textSearch("search_tsv", q, TS)
          .eq("status", "active")
          .limit(PER_TYPE * 2);
        if (f.topic) r = r.contains("topics", [f.topic]);
        if (f.since) r = r.gte("created_at", f.since);
        const rows = (await r).data ?? [];
        // Invite-only communities appear only to their members.
        const invite = rows.filter((c) => c.join_mode === "invite").map((c) => c.id);
        let member = new Set<string>();
        if (invite.length) {
          const { data } = await db.from("community_members").select("community_id").eq("user_id", viewerId).eq("status", "active").in("community_id", invite);
          member = new Set((data ?? []).map((m) => m.community_id));
        }
        return rows
          .filter((c) => c.join_mode !== "invite" || member.has(c.id))
          .slice(0, PER_TYPE)
          .map((c) => ({
            type: "community" as const,
            id: c.id,
            title: c.name,
            snippet: snip(c.description, q),
            href: `/communities/${c.slug}`,
            date: c.created_at,
            source: "Community",
            image: c.cover_url,
          }));
      })(),
    );
  }

  if (run("project")) {
    jobs.push(
      (async () => {
        let r = db
          .from("projects")
          .select("id, title, brief, created_at")
          .textSearch("search_tsv", q, TS)
          .eq("status", "open")
          .limit(PER_TYPE);
        if (f.since) r = r.gte("created_at", f.since);
        return ((await r).data ?? []).map((p) => ({
          type: "project" as const,
          id: p.id,
          title: p.title,
          snippet: snip(p.brief, q),
          href: `/projects/${p.id}`,
          date: p.created_at,
          source: "Open project",
          image: null,
        }));
      })(),
    );
  }

  if (run("case")) {
    jobs.push(
      (async () => {
        let r = db
          .from("case_studies")
          .select("id, title, summary, lessons, country, sponsored, created_at")
          .textSearch("search_tsv", q, TS)
          .eq("hidden", false)
          .order("sponsored", { ascending: true })
          .limit(PER_TYPE);
        if (f.country) r = r.eq("country", f.country);
        if (f.since) r = r.gte("created_at", f.since);
        return ((await r).data ?? []).map((c) => ({
          type: "case" as const,
          id: c.id,
          title: c.title,
          snippet: snip(c.summary || c.lessons, q),
          href: `/highway/playbook/${c.id}`,
          date: c.created_at,
          source: c.sponsored ? "Case study · Sponsored" : `Case study · ${c.country}`,
          image: null,
        }));
      })(),
    );
  }

  if (run("blog")) {
    jobs.push(
      (async () => {
        let r = db
          .from("blog_posts")
          .select("id, slug, title, excerpt, content, cover_url, published_at")
          .textSearch("search_tsv", q, TS)
          .eq("status", "published")
          .limit(PER_TYPE);
        if (f.since) r = r.gte("published_at", f.since);
        return ((await r).data ?? []).map((b) => ({
          type: "blog" as const,
          id: b.id,
          title: b.title,
          snippet: snip(b.excerpt || b.content, q),
          href: `/blog/${b.slug}`,
          date: b.published_at,
          source: "Etivio blog",
          image: b.cover_url,
        }));
      })(),
    );
  }

  if (run("person")) {
    jobs.push(
      (async () => {
        let r = db
          .from("profiles")
          .select("id, username, full_name, headline, avatar_url, country, created_at")
          .textSearch("search_tsv", q, SIMPLE)
          .eq("profile_public", true)
          .is("deleted_at", null)
          .not("username", "is", null)
          .eq("status", "active")
          .limit(PER_TYPE);
        if (f.country) r = r.eq("country", f.country);
        if (f.since) r = r.gte("created_at", f.since);
        return ((await r).data ?? []).map((p) => ({
          type: "person" as const,
          id: p.id,
          title: p.full_name || `@${p.username}`,
          snippet: p.headline ?? "",
          href: `/u/${p.username}`,
          date: null,
          source: [`@${p.username}`, p.country].filter(Boolean).join(" · "),
          image: p.avatar_url,
        }));
      })(),
    );
  }

  const results = (await Promise.allSettled(jobs)).flatMap((r) => (r.status === "fulfilled" ? r.value : []));

  if (!results.length) {
    await db.from("search_misses").insert({ query: q.slice(0, 200), filters: f, user_id: viewerId });
  }
  await saveHistory(viewerId, q, results.length);
  return results;
}

// History: one row per query per person (the latest search moves it to the top), last 50 kept.
const HISTORY_KEEP = 50;

async function saveHistory(userId: string, q: string, results: number) {
  const db = createAdminClient();
  const query = q.slice(0, 200);
  await db.from("search_history").delete().eq("user_id", userId).ilike("query", query.replace(/[%_\\]/g, "\\$&"));
  await db.from("search_history").insert({ user_id: userId, query, results });
  const { data } = await db.from("search_history").select("id").eq("user_id", userId).order("created_at", { ascending: false }).range(HISTORY_KEEP, HISTORY_KEEP + 50);
  if (data?.length) await db.from("search_history").delete().in("id", data.map((r) => r.id));
}

export type HistoryItem = { id: number; query: string; results: number; at: string };

export async function searchHistory(userId: string, limit = 20): Promise<HistoryItem[]> {
  const { data } = await createAdminClient().from("search_history").select("id, query, results, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit);
  return (data ?? []).map((r) => ({ id: r.id, query: r.query, results: r.results, at: r.created_at }));
}

export async function removeHistory(userId: string, id?: number) {
  let r = createAdminClient().from("search_history").delete().eq("user_id", userId);
  if (id) r = r.eq("id", id);
  await r;
}
