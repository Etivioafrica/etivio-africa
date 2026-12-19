"use server";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { activeAccess } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { campusOn } from "@/lib/data/campus";
import { PLAN_LIMITS, TEAM_MAX_DEFAULT, TEAM_MAX_LIMIT, getTeam, isMilestoneStatus, isTeamKind, parseSkills, type TeamKind } from "@/lib/data/campus-teams";
import { canStartProject } from "@/lib/data/workspaces";
import { moderate } from "@/lib/moderation";

// Highway teams (migration 0064). Every write comes through here, with the service role, after checking who is asking:
// the owner runs the team, active members use the workspace, and everyone else can only look at the card and ask to join.

type Result = { ok?: string; error?: string };
const str = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);
const UUID = /^[0-9a-f-]{36}$/i;

async function viewer() {
  const user = await getCurrentUser();
  if (!(await campusOn())) redirect("/learn");
  return user;
}

// The team, and what this person may do in it. Null when the team doesn't exist or isn't visible to them.
async function access(teamId: string) {
  // Project pages live under /workspace and work whether or not Highway is switched on.
  const user = await getCurrentUser();
  const team = await getTeam(teamId, user.id);
  if (!team) return null;
  return { user, db: createAdminClient(), team };
}

export async function createTeam(_prev: Result | null, fd: FormData): Promise<Result> {
  const user = await viewer();
  const title = str(fd, "title", 120);
  const goal = str(fd, "goal", 2000);
  const lookingFor = str(fd, "looking_for", 300);
  if (title.length < 4) return { error: "Give the team a name of at least 4 characters." };
  if (goal.length < 10) return { error: "Say what the team is for in a sentence or two." };
  const rawKind = str(fd, "kind", 20);
  const kind: TeamKind = isTeamKind(rawKind) ? rawKind : "project";
  const max = Math.min(TEAM_MAX_LIMIT, Math.max(2, Math.round(Number(fd.get("max_members")) || TEAM_MAX_DEFAULT)));
  const { stage, openRoles } = stageFields(fd);
  const brief = briefFields(fd);
  const skills = parseSkills(str(fd, "skills", 400));
  const room = await canStartProject(user.id);
  if (!room.ok) return { error: `Your ${PLAN_LIMITS[room.plan].label} plan runs ${room.limit} projects at a time. Finish or archive one, or upgrade, to start another.` };

  const db = createAdminClient();
  // A linked course must be one this person is enrolled in.
  let courseId: string | null = null;
  const wantedCourse = str(fd, "course_id", 40);
  if (wantedCourse) {
    if (!UUID.test(wantedCourse)) return { error: "Pick one of your own courses." };
    const { data: enrolled } = await db.from("enrollments").select("course_id").eq("user_id", user.id).eq("course_id", wantedCourse).or(activeAccess()).maybeSingle();
    if (!enrolled) return { error: "You can link a team to a course you're enrolled in." };
    courseId = wantedCourse;
  }

  // Started from a Highway question: keep the link so the project shows where it came from.
  let fromPost: string | null = null;
  const wantedPost = str(fd, "from_post_id", 40);
  if (UUID.test(wantedPost)) {
    const { data: post } = await db.from("campus_posts").select("id").eq("id", wantedPost).eq("hidden", false).maybeSingle();
    fromPost = post?.id ?? null;
  }

  const mod = await moderate("campus_team", user.id, [title, goal, lookingFor, skills.join(", "), ...briefText(brief)], "/highway/teams");
  if (mod.error) return { error: mod.error };
  const { data, error } = await db.from("campus_teams").insert({ owner_id: user.id, title, goal, looking_for: lookingFor, skills, kind, course_id: courseId, max_members: max, stage, open_roles: openRoles, ...brief, from_post_id: fromPost, hidden: mod.hold }).select("id").single();
  if (error || !data) return { error: "Couldn't start the team. Try again." };
  await mod.record(data.id);
  refresh();
  redirect(`/workspace/${data.id}`);
}

// Edit the basics. The owner only; the new text is checked again.
export async function updateTeam(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await access(str(fd, "team_id", 40));
  if (!a || !a.team.isOwner) return { error: "Only the team's owner can edit it." };
  const title = str(fd, "title", 120);
  const goal = str(fd, "goal", 2000);
  const lookingFor = str(fd, "looking_for", 300);
  if (title.length < 4) return { error: "Give the team a name of at least 4 characters." };
  if (goal.length < 10) return { error: "Say what the team is for in a sentence or two." };
  const skills = parseSkills(str(fd, "skills", 400));
  // The size can't drop below the people already in.
  const max = Math.min(TEAM_MAX_LIMIT, Math.max(2, a.team.members, Math.round(Number(fd.get("max_members")) || a.team.maxMembers)));
  const { stage, openRoles } = stageFields(fd);
  const brief = briefFields(fd);
  const mod = await moderate("campus_team", a.user.id, [title, goal, lookingFor, skills.join(", "), ...briefText(brief)], `/highway/teams/${a.team.id}`);
  if (mod.error) return { error: mod.error };
  const { error } = await a.db.from("campus_teams").update({ title, goal, looking_for: lookingFor, skills, max_members: max, stage, open_roles: openRoles, ...brief, hidden: mod.hold, updated_at: new Date().toISOString() }).eq("id", a.team.id);
  if (error) return { error: "Couldn't save. Try again." };
  await mod.record(a.team.id);
  refresh();
  return { ok: mod.hold ? "Saved. The team shows to others once it has been checked." : "Saved." };
}

// Ask to join. The owner gets a notification (a database trigger) and approves or declines.
export async function requestToJoin(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await access(str(fd, "team_id", 40));
  if (!a) return { error: "That team wasn't found." };
  if (a.team.mine?.status === "active") return { ok: "You're already in this team." };
  if (a.team.mine?.status === "pending") return { ok: "You've already asked. The owner will reply soon." };
  if (a.team.status !== "open") return { error: "This project isn't taking new people." };
  if (a.team.full) return { error: "This project is full." };
  if (fd.get("accept_terms") !== "1") return { error: "Read the terms and tick the box to accept them." };
  const message = str(fd, "message", 500);
  const mod = await moderate("campus_team", a.user.id, [message], `/highway/teams/${a.team.id}`);
  if (mod.error) return { error: mod.error };
  const now = new Date().toISOString();
  const open = a.team.joinMode === "open";
  const row = { status: open ? "active" : "pending", message, terms_accepted_at: now, joined_at: open ? now : null, left_at: null };
  // Someone who left before comes back on the same row, so their earlier credit stays with them.
  const { data: before } = await a.db.from("campus_team_members").select("user_id").eq("team_id", a.team.id).eq("user_id", a.user.id).maybeSingle();
  const { error } = before
    ? await a.db.from("campus_team_members").update(row).eq("team_id", a.team.id).eq("user_id", a.user.id)
    : await a.db.from("campus_team_members").insert({ team_id: a.team.id, user_id: a.user.id, role: "member", ...row });
  if (error) return { error: open ? "Couldn't join. Try again." : "Couldn't send your request. Try again." };
  refresh();
  return { ok: open ? "You're in. Welcome to the project." : "Request sent. You'll get a notification when the owner replies." };
}

// Approve or decline a request (owner or admin). Approving checks there is still room.
export async function decideRequest(fd: FormData) {
  const a = await access(str(fd, "team_id", 40));
  const userId = str(fd, "user_id", 40);
  if (!a || !a.team.canManage || !UUID.test(userId)) return;
  if (fd.get("approve") === "1") {
    if (a.team.full) return;
    await a.db.from("campus_team_members").update({ status: "active", joined_at: new Date().toISOString() }).eq("team_id", a.team.id).eq("user_id", userId).eq("status", "pending");
  } else {
    await a.db.from("campus_team_members").delete().eq("team_id", a.team.id).eq("user_id", userId).eq("status", "pending");
  }
  refresh();
}

// Take someone out of the team (owner or admin). The owner themself can't be removed.
export async function removeMember(fd: FormData) {
  const a = await access(str(fd, "team_id", 40));
  const userId = str(fd, "user_id", 40);
  if (!a || !a.team.canManage || !UUID.test(userId) || userId === a.team.ownerId) return;
  // Only the owner takes out an admin.
  if (!a.team.isOwner) {
    const { data: target } = await a.db.from("campus_team_members").select("role").eq("team_id", a.team.id).eq("user_id", userId).maybeSingle();
    if (target?.role === "admin") return;
  }
  // Active people are marked as left (they keep credit); a pending request is simply removed.
  await a.db.from("campus_team_members").update({ status: "left", left_at: new Date().toISOString() }).eq("team_id", a.team.id).eq("user_id", userId).eq("status", "active").neq("role", "owner");
  await a.db.from("campus_team_members").delete().eq("team_id", a.team.id).eq("user_id", userId).eq("status", "pending");
  await a.db.from("campus_team_tasks").update({ assignee_id: null }).eq("team_id", a.team.id).eq("assignee_id", userId);
  refresh();
}

// Leave the team, or take back a request. Owners stay: they close the team or finish it instead.
export async function leaveTeam(fd: FormData) {
  const a = await access(str(fd, "team_id", 40));
  if (!a || a.team.isOwner) return;
  // Taking back a request removes it. Leaving keeps the row as "left" so credit for the work stays.
  await a.db.from("campus_team_members").delete().eq("team_id", a.team.id).eq("user_id", a.user.id).eq("status", "pending");
  await a.db.from("campus_team_members").update({ status: "left", left_at: new Date().toISOString(), contribution: str(fd, "contribution", 300) }).eq("team_id", a.team.id).eq("user_id", a.user.id).eq("status", "active").neq("role", "owner");
  await a.db.from("campus_team_tasks").update({ assignee_id: null }).eq("team_id", a.team.id).eq("assignee_id", a.user.id);
  refresh();
}

// Open it to new people again, close it to new people, or mark the work finished (owner only).
export async function setTeamStatus(fd: FormData) {
  const a = await access(str(fd, "team_id", 40));
  const status = str(fd, "status", 10);
  if (!a || !a.team.isOwner || !["open", "closed", "archived"].includes(status)) return;
  const now = new Date().toISOString();
  await a.db.from("campus_teams").update({ status, done_at: status === "archived" ? now : null, updated_at: now }).eq("id", a.team.id);
  refresh();
}

// Publish the finished work: a short write-up of what was made. The project's links show as its output.
export async function publishTeam(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await access(str(fd, "team_id", 40));
  if (!a || !a.team.isOwner) return { error: "Only the project's owner can publish it." };
  const outcome = str(fd, "outcome", 3000);
  if (outcome.length < 20) return { error: "Say what the project made, in a few sentences." };
  const mod = await moderate("campus_team", a.user.id, [outcome], `/highway/teams/${a.team.id}`);
  if (mod.error) return { error: mod.error };
  const now = new Date().toISOString();
  const { error } = await a.db.from("campus_teams").update({ status: "published", outcome, published_at: now, done_at: now, hidden: a.team.hidden || mod.hold, updated_at: now }).eq("id", a.team.id);
  if (error) return { error: "Couldn't publish. Try again." };
  await mod.record(a.team.id);
  refresh();
  return { ok: "Published. Everyone can now see what the project made and who made it." };
}

// ---------------------------------------------------------------------------------------------------------------------
// Milestones: any active member adds them and moves them along; the owner or the person who added one can delete it.

export async function addMilestone(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await memberAccess(str(fd, "team_id", 40));
  if (!a) return { error: "Join the project to add milestones." };
  const title = str(fd, "title", 200);
  if (title.length < 2) return { error: "Name the milestone first." };
  const due = str(fd, "due_on", 10);
  const dueOn = /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null;
  const mod = await moderate("campus_team_post", a.user.id, [title], `/highway/teams/${a.team.id}`);
  if (mod.error) return { error: mod.error };
  const { error } = await a.db.from("campus_team_milestones").insert({ team_id: a.team.id, title, due_on: dueOn, created_by: a.user.id });
  if (error) return { error: "Couldn't add the milestone. Try again." };
  refresh();
  return { ok: "Milestone added." };
}

export async function setMilestone(fd: FormData) {
  const a = await memberAccess(str(fd, "team_id", 40));
  const id = str(fd, "milestone_id", 40);
  const status = str(fd, "status", 10);
  if (!a || !UUID.test(id) || !isMilestoneStatus(status)) return;
  await a.db.from("campus_team_milestones").update({ status, done_at: status === "done" ? new Date().toISOString() : null }).eq("id", id).eq("team_id", a.team.id);
  refresh();
}

export async function deleteMilestone(fd: FormData) {
  const a = await memberAccess(str(fd, "team_id", 40));
  const id = str(fd, "milestone_id", 40);
  if (!a || !UUID.test(id)) return;
  let q = a.db.from("campus_team_milestones").delete().eq("id", id).eq("team_id", a.team.id);
  if (!a.team.isOwner) q = q.eq("created_by", a.user.id);
  await q;
  refresh();
}

// ---------------------------------------------------------------------------------------------------------------------
// Workspace: active members only.

async function memberAccess(teamId: string) {
  const a = await access(teamId);
  return a && a.team.isMember ? a : null;
}

export async function addTask(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await memberAccess(str(fd, "team_id", 40));
  if (!a) return { error: "Join the team to add tasks." };
  const title = str(fd, "title", 200);
  if (!title) return { error: "Write the task first." };
  const mod = await moderate("campus_team_post", a.user.id, [title], `/highway/teams/${a.team.id}`);
  if (mod.error) return { error: mod.error };
  // An assignee has to be someone in the team.
  let assignee: string | null = null;
  const wanted = str(fd, "assignee_id", 40);
  if (wanted) {
    const { data: m } = UUID.test(wanted) ? await a.db.from("campus_team_members").select("user_id").eq("team_id", a.team.id).eq("user_id", wanted).eq("status", "active").maybeSingle() : { data: null };
    if (!m) return { error: "Pick someone who is in the team." };
    assignee = wanted;
  }
  const { error } = await a.db.from("campus_team_tasks").insert({ team_id: a.team.id, title, assignee_id: assignee, created_by: a.user.id });
  if (error) return { error: "Couldn't add the task. Try again." };
  refresh();
  return { ok: "Task added." };
}

export async function toggleTask(fd: FormData) {
  const a = await memberAccess(str(fd, "team_id", 40));
  const id = str(fd, "task_id", 40);
  if (!a || !UUID.test(id)) return;
  const done = fd.get("done") === "1";
  await a.db.from("campus_team_tasks").update({ done, done_by: done ? a.user.id : null, done_at: done ? new Date().toISOString() : null }).eq("id", id).eq("team_id", a.team.id);
  refresh();
}

export async function deleteTask(fd: FormData) {
  const a = await memberAccess(str(fd, "team_id", 40));
  const id = str(fd, "task_id", 40);
  if (!a || !UUID.test(id)) return;
  await a.db.from("campus_team_tasks").delete().eq("id", id).eq("team_id", a.team.id);
  refresh();
}

export async function addLink(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await memberAccess(str(fd, "team_id", 40));
  if (!a) return { error: "Join the team to add links." };
  const url = str(fd, "url", 1000);
  const title = str(fd, "title", 120) || url.replace(/^https?:\/\//i, "").slice(0, 120);
  let valid = false;
  try {
    const u = new URL(url);
    valid = u.protocol === "https:" || u.protocol === "http:";
  } catch {
    valid = false;
  }
  if (!valid) return { error: "Paste a full link that starts with https://" };
  const mod = await moderate("campus_team_post", a.user.id, [title, url], `/highway/teams/${a.team.id}`);
  if (mod.error) return { error: mod.error };
  const { error } = await a.db.from("campus_team_links").insert({ team_id: a.team.id, title, url, added_by: a.user.id });
  if (error) return { error: "Couldn't add the link. Try again." };
  refresh();
  return { ok: "Link added." };
}

// The person who added a link, or the owner, can remove it.
export async function deleteLink(fd: FormData) {
  const a = await memberAccess(str(fd, "team_id", 40));
  const id = str(fd, "link_id", 40);
  if (!a || !UUID.test(id)) return;
  const { data: link } = await a.db.from("campus_team_links").select("id, added_by").eq("id", id).eq("team_id", a.team.id).maybeSingle();
  if (!link || (link.added_by !== a.user.id && !a.team.isOwner)) return;
  await a.db.from("campus_team_links").delete().eq("id", id);
  refresh();
}

export async function postMessage(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await memberAccess(str(fd, "team_id", 40));
  if (!a) return { error: "Join the team to post." };
  const body = str(fd, "body", 2000);
  if (!body) return { error: "Write something first." };
  const mod = await moderate("campus_team_post", a.user.id, [body], `/highway/teams/${a.team.id}`);
  if (mod.error) return { error: mod.error };
  const { data, error } = await a.db.from("campus_team_posts").insert({ team_id: a.team.id, author_id: a.user.id, body, hidden: mod.hold }).select("id").single();
  if (error || !data) return { error: "Couldn't post. Try again." };
  await mod.record(data.id);
  refresh();
  return { ok: mod.hold ? "Posted. It shows to the team once it has been checked." : "Posted." };
}

// The author, or the team's owner, can delete a message.
export async function deletePost(fd: FormData) {
  const a = await memberAccess(str(fd, "team_id", 40));
  const id = str(fd, "post_id", 40);
  if (!a || !UUID.test(id)) return;
  const { data: post } = await a.db.from("campus_team_posts").select("id, author_id").eq("id", id).eq("team_id", a.team.id).maybeSingle();
  if (!post || (post.author_id !== a.user.id && !a.team.isOwner)) return;
  await a.db.from("campus_team_posts").delete().eq("id", id);
  refresh();
}

// Stage (Idea / Planning / Building / Launched) and how many roles are open, from a team form.
// The open-project brief: what gets made, time asked of people, rules, how people join and the terms they accept.
function briefFields(fd: FormData) {
  return {
    deliverable: str(fd, "deliverable", 1000),
    commitment: str(fd, "commitment", 200),
    rules: str(fd, "rules", 1500),
    join_mode: fd.get("join_mode") === "open" ? "open" : "approval",
    terms_ownership: str(fd, "terms_ownership", 500),
    terms_credit: str(fd, "terms_credit", 500),
    terms_payment: str(fd, "terms_payment", 500),
  };
}
const briefText = (b: ReturnType<typeof briefFields>) => [b.deliverable, b.commitment, b.rules, b.terms_ownership, b.terms_credit, b.terms_payment].filter(Boolean);

function stageFields(fd: FormData) {
  const raw = String(fd.get("stage") ?? "");
  const stage = ["idea", "planning", "building", "launched"].includes(raw) ? raw : "idea";
  const openRoles = Math.min(50, Math.max(0, Math.round(Number(fd.get("open_roles")) || 0)));
  return { stage, openRoles };
}
