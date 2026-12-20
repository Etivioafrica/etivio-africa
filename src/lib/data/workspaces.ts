import "server-only";
import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLAN_LIMITS, isPlan, memberCap, toRole, type Plan, type ProjectRole } from "./campus-teams-shared";

// Project workspaces (migration 0094): plans and their limits, and invites. Read with the service role; callers check
// who is asking first.

export const newToken = () => randomBytes(24).toString("base64url");

export type PlanInfo = { plan: Plan; studentStatus: "none" | "pending" | "verified" | "rejected"; school: string; schoolEmail: string | null; note: string };

export async function getPlan(userId: string): Promise<PlanInfo> {
  const { data } = await createAdminClient().from("project_plans").select("plan, student_status, school, school_email, note").eq("user_id", userId).maybeSingle();
  if (!data) return { plan: "free", studentStatus: "none", school: "", schoolEmail: null, note: "" };
  const s = data.student_status;
  return {
    plan: isPlan(data.plan) ? data.plan : "free",
    studentStatus: s === "pending" || s === "verified" || s === "rejected" ? s : "none",
    school: data.school,
    schoolEmail: data.school_email,
    note: data.note,
  };
}

// Projects that count against the plan: ones this person owns that haven't ended.
export async function ownedProjectCount(userId: string) {
  const { count } = await createAdminClient().from("campus_teams").select("id", { count: "exact", head: true }).eq("owner_id", userId).in("status", ["open", "closed"]);
  return count ?? 0;
}

export async function canStartProject(userId: string) {
  const [{ plan }, owned] = await Promise.all([getPlan(userId), ownedProjectCount(userId)]);
  const limit = PLAN_LIMITS[plan].projects;
  return { plan, owned, limit, ok: owned < limit };
}

export type Invite = { id: string; teamId: string; teamTitle: string; email: string | null; userId: string | null; name: string | null; username: string | null; role: ProjectRole; token: string; invitedByName: string; expiresAt: string; createdAt: string; expired: boolean };

async function toInvites(rows: { id: string; team_id: string; email: string | null; user_id: string | null; role: string; token: string; invited_by: string | null; expires_at: string; created_at: string }[]): Promise<Invite[]> {
  if (!rows.length) return [];
  const db = createAdminClient();
  const peopleIds = [...new Set(rows.flatMap((r) => [r.user_id, r.invited_by]).filter(Boolean) as string[])];
  const [{ data: people }, { data: teams }] = await Promise.all([
    db.from("profiles").select("id, full_name, username").in("id", peopleIds.length ? peopleIds : ["00000000-0000-0000-0000-000000000000"]),
    db.from("campus_teams").select("id, title").in("id", [...new Set(rows.map((r) => r.team_id))]),
  ]);
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  const titles = new Map((teams ?? []).map((t) => [t.id, t.title]));
  const now = Date.now();
  return rows.map((r) => ({
    id: r.id,
    teamId: r.team_id,
    teamTitle: titles.get(r.team_id) ?? "A project",
    email: r.email,
    userId: r.user_id,
    name: r.user_id ? (who.get(r.user_id)?.full_name || "Etivio member") : null,
    username: r.user_id ? (who.get(r.user_id)?.username ?? null) : null,
    role: toRole(r.role),
    token: r.token,
    invitedByName: (r.invited_by && who.get(r.invited_by)?.full_name) || "Someone",
    expiresAt: r.expires_at,
    createdAt: r.created_at,
    expired: new Date(r.expires_at).getTime() < now,
  }));
}

const INV_COLS = "id, team_id, email, user_id, role, token, invited_by, expires_at, created_at";

// Open invites to a project, for its owner and admins.
export async function projectInvites(teamId: string) {
  const { data } = await createAdminClient().from("campus_team_invites").select(INV_COLS).eq("team_id", teamId).eq("status", "pending").order("created_at", { ascending: false });
  return toInvites(data ?? []);
}

// Invites waiting for this person. Email invites sent before they had an account are linked to them here.
export async function myInvites(userId: string, email: string) {
  const db = createAdminClient();
  if (email) await db.from("campus_team_invites").update({ user_id: userId }).is("user_id", null).eq("status", "pending").ilike("email", email);
  const { data } = await db.from("campus_team_invites").select(INV_COLS).eq("user_id", userId).eq("status", "pending").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false });
  return toInvites(data ?? []);
}

export async function inviteByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const { data } = await createAdminClient().from("campus_team_invites").select(`${INV_COLS}, status`).eq("token", token).maybeSingle();
  if (!data) return null;
  const [inv] = await toInvites([data]);
  return { ...inv, status: data.status };
}

// The shareable join link, shown to owners and admins only.
export async function inviteLinkToken(teamId: string) {
  const { data } = await createAdminClient().from("campus_teams").select("invite_token, invite_link_on").eq("id", teamId).maybeSingle();
  return data?.invite_link_on ? data.invite_token : null;
}

// After a plan change, the owner's private projects take the new member cap. Public Highway projects keep the size
// their owner picked.
export async function applyPlanCaps(userId: string, plan: Plan) {
  await createAdminClient().from("campus_teams").update({ max_members: memberCap(plan) }).eq("owner_id", userId).eq("visibility", "private");
}

// Confirm a student from the link in their school email.
export async function confirmStudentToken(token: string, userId: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return false;
  const db = createAdminClient();
  const { data } = await db.from("project_plans").select("user_id, school_token_expires_at, plan").eq("school_token", token).maybeSingle();
  if (!data || data.user_id !== userId || !data.school_token_expires_at || new Date(data.school_token_expires_at).getTime() < Date.now()) return false;
  const now = new Date().toISOString();
  const plan: Plan = data.plan === "pro" ? "pro" : "student";
  await db.from("project_plans").update({ plan, student_status: "verified", school_token: null, school_token_expires_at: null, verified_at: now, updated_at: now }).eq("user_id", userId);
  await applyPlanCaps(userId, plan);
  return true;
}
