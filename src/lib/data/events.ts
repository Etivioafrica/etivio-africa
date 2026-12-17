import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type EventCard = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
  mode: "online" | "in_person";
  venue: string | null;
  city: string | null;
  country: string | null;
  coverUrl: string | null;
  capacity: number | null;
  status: string;
  going: number;
  imGoing: boolean;
  // Only for people going (and staff): the online join link.
  joinUrl: string | null;
  community: { name: string; slug: string } | null;
};

const COLS = "id, title, description, starts_at, ends_at, mode, join_url, venue, city, country, cover_url, capacity, status, community_id";

type Row = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  mode: string;
  join_url: string | null;
  venue: string | null;
  city: string | null;
  country: string | null;
  cover_url: string | null;
  capacity: number | null;
  status: string;
  community_id: string | null;
};

async function decorate(rows: Row[], viewerId: string | null, staff = false): Promise<EventCard[]> {
  if (!rows.length) return [];
  const db = createAdminClient();
  const ids = rows.map((r) => r.id);
  const communityIds = [...new Set(rows.map((r) => r.community_id).filter((x): x is string => !!x))];
  const [{ data: attendees }, { data: groups }] = await Promise.all([
    db.from("event_attendees").select("event_id, user_id").in("event_id", ids),
    communityIds.length ? db.from("communities").select("id, name, slug").in("id", communityIds) : Promise.resolve({ data: [] as { id: string; name: string; slug: string }[] }),
  ]);
  const going = new Map<string, number>();
  const mine = new Set<string>();
  for (const a of attendees ?? []) {
    going.set(a.event_id, (going.get(a.event_id) ?? 0) + 1);
    if (a.user_id === viewerId) mine.add(a.event_id);
  }
  const groupBy = new Map((groups ?? []).map((g) => [g.id, { name: g.name, slug: g.slug }]));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    mode: r.mode === "in_person" ? "in_person" : "online",
    venue: r.venue,
    city: r.city,
    country: r.country,
    coverUrl: r.cover_url,
    capacity: r.capacity,
    status: r.status,
    going: going.get(r.id) ?? 0,
    imGoing: mine.has(r.id),
    joinUrl: mine.has(r.id) || staff ? r.join_url : null,
    community: r.community_id ? (groupBy.get(r.community_id) ?? null) : null,
  }));
}

// Published events that haven't ended yet, soonest first.
export async function listUpcomingEvents(viewerId: string | null, limit = 50) {
  const db = createAdminClient();
  const now = new Date().toISOString();
  const { data } = await db
    .from("events")
    .select(COLS)
    .eq("status", "published")
    .or(`ends_at.gte.${now},and(ends_at.is.null,starts_at.gte.${new Date(Date.now() - 3 * 3600_000).toISOString()})`)
    .order("starts_at")
    .limit(limit);
  return decorate((data ?? []) as Row[], viewerId);
}

// Recent past events, newest first.
export async function listPastEvents(viewerId: string | null, limit = 30) {
  const db = createAdminClient();
  const { data } = await db
    .from("events")
    .select(COLS)
    .eq("status", "published")
    .lt("starts_at", new Date(Date.now() - 3 * 3600_000).toISOString())
    .order("starts_at", { ascending: false })
    .limit(limit);
  return decorate((data ?? []) as Row[], viewerId);
}

export async function getEvent(id: string, viewerId: string | null, staff = false) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await createAdminClient().from("events").select(COLS).eq("id", id).maybeSingle();
  if (!data || (data.status === "draft" && !staff)) return null;
  return (await decorate([data as Row], viewerId, staff))[0];
}

// Highway right side: communities ranked by activity this week (new posts + new members), active ones only.
export async function topCommunities(limit = 4) {
  const db = createAdminClient();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [{ data: posts }, { data: joins }, { data: groups }] = await Promise.all([
    db.from("community_posts").select("community_id").gte("created_at", weekAgo).limit(5000),
    db.from("community_members").select("community_id").eq("status", "active").gte("joined_at", weekAgo).limit(5000),
    db.from("communities").select("id, slug, name, cover_url, join_mode").eq("status", "active"),
  ]);
  const score = new Map<string, number>();
  for (const p of posts ?? []) score.set(p.community_id, (score.get(p.community_id) ?? 0) + 1);
  for (const j of joins ?? []) score.set(j.community_id, (score.get(j.community_id) ?? 0) + 1);
  const ranked = (groups ?? []).filter((g) => (score.get(g.id) ?? 0) > 0).sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0)).slice(0, limit);
  if (!ranked.length) return [];
  const { data: members } = await db.from("community_members").select("community_id").eq("status", "active").in("community_id", ranked.map((g) => g.id));
  const count = new Map<string, number>();
  for (const m of members ?? []) count.set(m.community_id, (count.get(m.community_id) ?? 0) + 1);
  return ranked.map((g) => ({ id: g.id, slug: g.slug, name: g.name, coverUrl: g.cover_url, joinMode: g.join_mode, members: count.get(g.id) ?? 0, activity: score.get(g.id) ?? 0 }));
}

// Highway right side: open teams ranked by activity this week (posts, new tasks, new links, new members).
export async function activeProjects(limit = 4) {
  const db = createAdminClient();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [{ data: posts }, { data: tasks }, { data: links }, { data: joins }] = await Promise.all([
    db.from("campus_team_posts").select("team_id").gte("created_at", weekAgo).limit(5000),
    db.from("campus_team_tasks").select("team_id").gte("created_at", weekAgo).limit(5000),
    db.from("campus_team_links").select("team_id").gte("created_at", weekAgo).limit(5000),
    db.from("campus_team_members").select("team_id").eq("status", "active").gte("joined_at", weekAgo).limit(5000),
  ]);
  const score = new Map<string, number>();
  for (const r of [...(posts ?? []), ...(tasks ?? []), ...(links ?? []), ...(joins ?? [])]) score.set(r.team_id, (score.get(r.team_id) ?? 0) + 1);
  const ids = [...score.keys()];
  if (!ids.length) return [];
  const { data: teams } = await db.from("campus_teams").select("id, title, looking_for, kind, status, stage, open_roles").in("id", ids).eq("hidden", false).eq("status", "open");
  const ranked = (teams ?? []).sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0)).slice(0, limit);
  const { data: members } = ranked.length ? await db.from("campus_team_members").select("team_id").eq("status", "active").in("team_id", ranked.map((t) => t.id)) : { data: [] };
  const count = new Map<string, number>();
  for (const m of members ?? []) count.set(m.team_id, (count.get(m.team_id) ?? 0) + 1);
  return ranked.map((t) => ({ id: t.id, title: t.title, lookingFor: t.looking_for, kind: t.kind, stage: t.stage, openRoles: t.open_roles, members: count.get(t.id) ?? 0 }));
}

// An event without an end time counts as running for 3 hours.
export const pastCutoff = () => new Date(Date.now() - 3 * 3600_000).toISOString();
export const eventOver = (startsAt: string, endsAt: string | null) => Date.parse(endsAt ?? startsAt) + (endsAt ? 0 : 3 * 3600_000) < Date.now();


// Published events someone said they're going to, newest first (public profile).
export async function eventsForUser(userId: string, limit = 30) {
  const db = createAdminClient();
  const { data: rows } = await db.from("event_attendees").select("event_id").eq("user_id", userId).limit(200);
  const ids = (rows ?? []).map((r) => r.event_id);
  if (!ids.length) return [];
  const { data } = await db.from("events").select(COLS).in("id", ids).eq("status", "published").order("starts_at", { ascending: false }).limit(limit);
  return decorate((data ?? []) as Row[], null);
}
