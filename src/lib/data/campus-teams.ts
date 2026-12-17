import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Highway teams: students team up to build a project or study together (migration 0064).
// Read with the service role; every caller checks who is asking first, and only active members get the workspace.

import { isTeamKind, type TeamKind, type TeamStatus } from "./campus-teams-shared";
export * from "./campus-teams-shared";

export type TeamCard = {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerAvatar: string | null;
  title: string;
  goal: string;
  lookingFor: string;
  skills: string[];
  kind: TeamKind;
  courseId: string | null;
  courseTitle: string | null;
  maxMembers: number;
  stage: string;
  openRoles: number;
  members: number;
  status: TeamStatus;
  hidden: boolean;
  createdAt: string;
  // What the signed-in person is to this team.
  mine: { role: "owner" | "member"; status: "pending" | "active" } | null;
};

export type TeamMember = { userId: string; name: string; username: string | null; avatar: string | null; role: "owner" | "member"; status: "pending" | "active"; message: string; joinedAt: string | null };
export type TeamTask = { id: string; title: string; done: boolean; assigneeId: string | null; assigneeName: string | null; createdAt: string };
export type TeamLink = { id: string; title: string; url: string; addedBy: string | null; createdAt: string };
export type TeamPost = { id: string; authorId: string; authorName: string; authorAvatar: string | null; body: string; hidden: boolean; createdAt: string; mine: boolean };

export type Team = TeamCard & {
  isOwner: boolean;
  isMember: boolean;
  full: boolean;
};

export type Workspace = {
  members: TeamMember[];
  requests: TeamMember[];
  tasks: TeamTask[];
  links: TeamLink[];
  posts: TeamPost[];
};

const T_COLS = "id, owner_id, title, goal, looking_for, skills, kind, course_id, max_members, status, hidden, created_at, stage, open_roles";

type TRow = { id: string; owner_id: string; title: string; goal: string; looking_for: string; skills: string[]; kind: string; course_id: string | null; max_members: number; status: string; hidden: boolean; created_at: string; stage: string; open_roles: number };

async function people(ids: string[]) {
  if (!ids.length) return new Map<string, { name: string; username: string | null; avatar: string | null }>();
  const { data } = await createAdminClient().from("profiles").select("id, full_name, username, avatar_url").in("id", [...new Set(ids)]);
  return new Map((data ?? []).map((p) => [p.id, { name: p.full_name || "Etivio member", username: p.username, avatar: p.avatar_url }]));
}

async function toCards(rows: TRow[], viewerId: string): Promise<TeamCard[]> {
  if (!rows.length) return [];
  const db = createAdminClient();
  const ids = rows.map((r) => r.id);
  const courseIds = rows.map((r) => r.course_id).filter(Boolean) as string[];
  const [who, { data: members }, { data: courses }] = await Promise.all([
    people(rows.map((r) => r.owner_id)),
    db.from("campus_team_members").select("team_id, user_id, role, status").in("team_id", ids),
    courseIds.length ? db.from("courses").select("id, title").in("id", courseIds) : Promise.resolve({ data: [] as { id: string; title: string }[] }),
  ]);
  const titles = new Map((courses ?? []).map((c) => [c.id, c.title]));
  const counts = new Map<string, number>();
  const mine = new Map<string, TeamCard["mine"]>();
  for (const m of members ?? []) {
    if (m.status === "active") counts.set(m.team_id, (counts.get(m.team_id) ?? 0) + 1);
    if (m.user_id === viewerId) mine.set(m.team_id, { role: m.role as "owner" | "member", status: m.status as "pending" | "active" });
  }
  return rows.map((r) => ({
    id: r.id,
    ownerId: r.owner_id,
    ownerName: who.get(r.owner_id)?.name ?? "A learner",
    ownerAvatar: who.get(r.owner_id)?.avatar ?? null,
    title: r.title,
    goal: r.goal,
    lookingFor: r.looking_for,
    skills: r.skills ?? [],
    kind: (isTeamKind(r.kind) ? r.kind : "other") as TeamKind,
    courseId: r.course_id,
    courseTitle: r.course_id ? (titles.get(r.course_id) ?? null) : null,
    maxMembers: r.max_members,
    stage: r.stage,
    openRoles: r.open_roles,
    members: counts.get(r.id) ?? 0,
    status: r.status as TeamStatus,
    hidden: r.hidden,
    createdAt: r.created_at,
    mine: mine.get(r.id) ?? null,
  }));
}

export type TeamQuery = { q?: string; kind?: TeamKind; courseId?: string; skill?: string; mine?: boolean };

// Open teams people can join, newest first. Held teams show only to their owner.
export async function listTeams(viewerId: string, query: TeamQuery = {}, limit = 60): Promise<TeamCard[]> {
  const db = createAdminClient();
  let q = db.from("campus_teams").select(T_COLS).order("created_at", { ascending: false }).limit(limit);
  q = q.or(`hidden.eq.false,owner_id.eq.${viewerId}`);
  if (query.kind) q = q.eq("kind", query.kind);
  if (query.courseId) q = q.eq("course_id", query.courseId);
  if (query.skill) q = q.contains("skills", [query.skill]);
  if (query.q) {
    // Keep only letters, numbers and spaces so the text can't break the filter.
    const term = query.q.replace(/[^\p{L}\p{N} ]/gu, " ").trim();
    if (term) q = q.or(`title.ilike.%${term}%,goal.ilike.%${term}%,looking_for.ilike.%${term}%`);
  }
  if (!query.mine) q = q.eq("status", "open");
  const { data } = await q;
  let cards = await toCards(data ?? [], viewerId);
  if (query.mine) cards = cards.filter((c) => c.mine);
  return cards;
}

// Teams this person belongs to (or has asked to join), for the "My teams" tab.
export async function myTeams(userId: string) {
  const { data: rows } = await createAdminClient().from("campus_team_members").select("team_id").eq("user_id", userId);
  const ids = (rows ?? []).map((r) => r.team_id);
  if (!ids.length) return [];
  const { data } = await createAdminClient().from("campus_teams").select(T_COLS).in("id", ids).order("created_at", { ascending: false });
  return toCards(data ?? [], userId);
}

export async function ownedTeamCount(userId: string) {
  const { count } = await createAdminClient().from("campus_teams").select("id", { count: "exact", head: true }).eq("owner_id", userId).neq("status", "done");
  return count ?? 0;
}

// One team and what the signed-in person is to it. Null when it doesn't exist or is held and isn't theirs.
export async function getTeam(id: string, viewerId: string): Promise<Team | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await createAdminClient().from("campus_teams").select(T_COLS).eq("id", id).maybeSingle();
  if (!data || (data.hidden && data.owner_id !== viewerId)) return null;
  const card = (await toCards([data], viewerId))[0];
  const isOwner = card.ownerId === viewerId;
  return { ...card, isOwner, isMember: card.mine?.status === "active", full: card.members >= card.maxMembers };
}

// The workspace: only for active members. Held thread messages show to their author alone.
export async function getWorkspace(teamId: string, viewerId: string, isOwner: boolean): Promise<Workspace> {
  const db = createAdminClient();
  const [{ data: members }, { data: tasks }, { data: links }, { data: posts }] = await Promise.all([
    db.from("campus_team_members").select("user_id, role, status, message, joined_at").eq("team_id", teamId).order("created_at"),
    db.from("campus_team_tasks").select("id, title, done, assignee_id, created_at").eq("team_id", teamId).order("done").order("created_at"),
    db.from("campus_team_links").select("id, title, url, added_by, created_at").eq("team_id", teamId).order("created_at", { ascending: false }),
    db.from("campus_team_posts").select("id, author_id, body, hidden, created_at").eq("team_id", teamId).order("created_at", { ascending: false }).limit(100),
  ]);
  const who = await people([...(members ?? []).map((m) => m.user_id), ...(posts ?? []).map((p) => p.author_id)]);
  const all: TeamMember[] = (members ?? []).map((m) => ({
    userId: m.user_id,
    name: who.get(m.user_id)?.name ?? "Member",
    username: who.get(m.user_id)?.username ?? null,
    avatar: who.get(m.user_id)?.avatar ?? null,
    role: m.role as "owner" | "member",
    status: m.status as "pending" | "active",
    message: m.message,
    joinedAt: m.joined_at,
  }));
  const active = all.filter((m) => m.status === "active");
  return {
    members: active,
    requests: isOwner ? all.filter((m) => m.status === "pending") : [],
    tasks: (tasks ?? []).map((t) => ({ id: t.id, title: t.title, done: t.done, assigneeId: t.assignee_id, assigneeName: t.assignee_id ? (active.find((m) => m.userId === t.assignee_id)?.name ?? null) : null, createdAt: t.created_at })),
    links: (links ?? []).map((l) => ({ id: l.id, title: l.title, url: l.url, addedBy: l.added_by, createdAt: l.created_at })),
    posts: (posts ?? [])
      .filter((p) => !p.hidden || p.author_id === viewerId)
      .map((p) => ({ id: p.id, authorId: p.author_id, authorName: who.get(p.author_id)?.name ?? "Member", authorAvatar: who.get(p.author_id)?.avatar ?? null, body: p.body, hidden: p.hidden, createdAt: p.created_at, mine: p.author_id === viewerId })),
  };
}
