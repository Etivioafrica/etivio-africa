"use server";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { INVITE_ROLES, PLAN_LIMITS, ROLE_LABEL, getTeam, isProjectType, isSchoolEmail, memberCap, toRole, type ProjectRole, type ProjectType } from "@/lib/data/campus-teams";
import { applyPlanCaps, canStartProject, getPlan, inviteByToken, newToken } from "@/lib/data/workspaces";
import { moderate } from "@/lib/moderation";
import { render } from "@/lib/email/layout";
import { sendEmail } from "@/lib/email/send";
import { siteUrl } from "@/lib/email/site";

// Project workspaces (migration 0094). Every write goes through here with the service role, after checking who is asking:
// owners and admins manage people and settings, invited people accept or decline, and the owner alone hands over or
// deletes the project.

type Result = { ok?: string; error?: string };
const str = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME = /^[a-z0-9_]{3,30}$/;

async function manage(teamId: string) {
  const user = await getCurrentUser();
  const team = await getTeam(teamId, user.id);
  if (!team || !team.canManage) return null;
  return { user, team, db: createAdminClient() };
}

// Active members against the cap. Paid plans store a cap of 100000.
async function hasRoom(teamId: string, max: number) {
  const { count } = await createAdminClient().from("campus_team_members").select("user_id", { count: "exact", head: true }).eq("team_id", teamId).eq("status", "active");
  return (count ?? 0) < max;
}

export async function createProject(_prev: Result | null, fd: FormData): Promise<Result> {
  const user = await getCurrentUser();
  const title = str(fd, "title", 120);
  const goal = str(fd, "goal", 2000);
  if (title.length < 4) return { error: "Give the project a name of at least 4 characters." };
  if (goal.length < 10) return { error: "Say what the project is about in a sentence or two." };
  const rawType = str(fd, "project_type", 20);
  const projectType: ProjectType = isProjectType(rawType) ? rawType : "personal";
  const visibility = fd.get("visibility") === "public" ? "public" : "private";
  const room = await canStartProject(user.id);
  if (!room.ok) return { error: `Your ${PLAN_LIMITS[room.plan].label} plan runs ${room.limit} projects at a time. Archive one, or confirm you're a student, to start another.` };

  const mod = await moderate("campus_team", user.id, [title, goal], "/workspace");
  if (mod.error) return { error: mod.error };
  const db = createAdminClient();
  const { data, error } = await db
    .from("campus_teams")
    .insert({ owner_id: user.id, title, goal, kind: "project", project_type: projectType, visibility, max_members: memberCap(room.plan), join_mode: "approval", hidden: mod.hold })
    .select("id")
    .single();
  if (error || !data) return { error: "Couldn't create the project. Try again." };
  await mod.record(data.id);
  refresh();
  redirect(`/workspace/${data.id}?tab=members`);
}

// Name, description, type and who can see it. Owner or admin.
export async function updateProject(_prev: Result | null, fd: FormData): Promise<Result> {
  const m = await manage(str(fd, "team_id", 40));
  if (!m) return { error: "Only the project's owner or an admin can change this." };
  const title = str(fd, "title", 120);
  const goal = str(fd, "goal", 2000);
  if (title.length < 4) return { error: "Give the project a name of at least 4 characters." };
  if (goal.length < 10) return { error: "Say what the project is about in a sentence or two." };
  const rawType = str(fd, "project_type", 20);
  const visibility = fd.get("visibility") === "public" ? "public" : "private";
  const mod = await moderate("campus_team", m.user.id, [title, goal], `/workspace/${m.team.id}`);
  if (mod.error) return { error: mod.error };
  const { error } = await m.db
    .from("campus_teams")
    .update({ title, goal, project_type: isProjectType(rawType) ? rawType : m.team.projectType, visibility, hidden: mod.hold, updated_at: new Date().toISOString() })
    .eq("id", m.team.id);
  if (error) return { error: "Couldn't save. Try again." };
  await mod.record(m.team.id);
  refresh();
  return { ok: "Saved." };
}

async function emailInvite(to: string, inviter: string, project: string, role: ProjectRole, token: string, hasAccount: boolean) {
  // New people sign up first and come straight back to the invite.
  const path = `/workspace/invite/${token}`;
  const url = hasAccount ? `${siteUrl()}${path}` : `${siteUrl()}/signup?next=${encodeURIComponent(path)}`;
  const { html, text } = render({
    preheader: `${inviter} invited you to ${project} on Etivio.`,
    banner: "invite",
    heading: `Join ${project}`,
    blocks: [{ p: `${inviter} invited you to work on ${project} with them on Etivio, as ${ROLE_LABEL[role].toLowerCase()}.` }, { p: "Projects on Etivio keep your team, tasks, milestones and conversation in one place. Accept to join; if you don't have an account yet, you'll create one first." }, { p: "This invite expires in 14 days." }],
    cta: { label: "Open the invite", url },
    reason: "You got this email because someone invited this address to a project on Etivio.",
  });
  await sendEmail({ to, subject: `${inviter} invited you to ${project}`, html, text, kind: "project_invite", ref: token });
}

// Invite by username or email. People with an account are told in the app; email invites also get an email.
export async function inviteMember(_prev: Result | null, fd: FormData): Promise<Result> {
  const m = await manage(str(fd, "team_id", 40));
  if (!m) return { error: "Only the project's owner or an admin can invite people." };
  const raw = str(fd, "who", 254).replace(/^@/, "");
  const role = toRole(str(fd, "role", 10));
  if (!INVITE_ROLES.includes(role)) return { error: "Pick a role." };
  if (role === "admin" && !m.team.isOwner) return { error: "Only the owner can invite admins." };
  if (!raw) return { error: "Enter a username or an email address." };
  if (!(await hasRoom(m.team.id, m.team.maxMembers))) return { error: "The project is full on its current plan." };

  const isEmail = raw.includes("@");
  const email = isEmail ? raw.toLowerCase() : null;
  if (isEmail && !EMAIL.test(raw)) return { error: "That email address doesn't look right." };
  if (!isEmail && !USERNAME.test(raw.toLowerCase())) return { error: "Usernames are 3 to 30 letters, numbers or underscores." };

  // Find the account behind the username or email, if there is one.
  let userId: string | null = null;
  let name = raw;
  if (!isEmail) {
    const { data } = await m.db.from("profiles").select("id, full_name").eq("username", raw.toLowerCase()).maybeSingle();
    if (!data) return { error: `Nobody has the username @${raw}.` };
    userId = data.id;
    name = data.full_name || `@${raw}`;
  } else {
    const { data } = await m.db.rpc("user_id_by_email", { p_email: email! });
    userId = (data as string | null) ?? null;
  }

  if (userId) {
    const { data: already } = await m.db.from("campus_team_members").select("status").eq("team_id", m.team.id).eq("user_id", userId).maybeSingle();
    if (already?.status === "active") return { ok: `${name} is already in the project.` };
  }
  // One open invite per person: send the same one again instead of making a second.
  let q = m.db.from("campus_team_invites").select("id, token").eq("team_id", m.team.id).eq("status", "pending");
  q = userId ? q.eq("user_id", userId) : q.ilike("email", email!);
  const { data: open } = await q.maybeSingle();
  const token = open?.token ?? newToken();
  if (open) {
    await m.db.from("campus_team_invites").update({ role, expires_at: new Date(Date.now() + 14 * 864e5).toISOString(), invited_by: m.user.id }).eq("id", open.id);
  } else {
    const { error } = await m.db.from("campus_team_invites").insert({ team_id: m.team.id, user_id: userId, email, role, token, invited_by: m.user.id });
    if (error) return { error: "Couldn't send the invite. Try again." };
  }
  if (email) await emailInvite(email, m.user.name || "A teammate", m.team.title, role, token, !!userId);
  refresh();
  return { ok: email ? `Invite sent to ${email}.` : `Invite sent to ${name}.` };
}

export async function resendInvite(fd: FormData) {
  const m = await manage(str(fd, "team_id", 40));
  if (!m) return;
  const { data: inv } = await m.db.from("campus_team_invites").select("id, email, user_id, role, token, sent_count").eq("id", str(fd, "invite_id", 40)).eq("team_id", m.team.id).eq("status", "pending").maybeSingle();
  if (!inv || inv.sent_count >= 5) return;
  await m.db.from("campus_team_invites").update({ sent_count: inv.sent_count + 1, expires_at: new Date(Date.now() + 14 * 864e5).toISOString() }).eq("id", inv.id);
  if (inv.email) await emailInvite(inv.email, m.user.name || "A teammate", m.team.title, toRole(inv.role), inv.token, !!inv.user_id);
  refresh();
}

export async function cancelInvite(fd: FormData) {
  const m = await manage(str(fd, "team_id", 40));
  if (!m) return;
  await m.db.from("campus_team_invites").update({ status: "cancelled", decided_at: new Date().toISOString() }).eq("id", str(fd, "invite_id", 40)).eq("team_id", m.team.id).eq("status", "pending");
  refresh();
}

// Accept or decline an invite. Email invites must be opened from the account with that address.
export async function answerInvite(fd: FormData) {
  const user = await getCurrentUser();
  const inv = await inviteByToken(str(fd, "token", 64));
  if (!inv || inv.status !== "pending" || inv.expired) redirect("/workspace");
  const forMe = inv.userId === user.id || (!!inv.email && inv.email.toLowerCase() === user.email.toLowerCase());
  if (!forMe) redirect(`/workspace/invite/${inv.token}`);
  const db = createAdminClient();
  const now = new Date().toISOString();
  if (fd.get("accept") !== "1") {
    await db.from("campus_team_invites").update({ status: "declined", decided_at: now, user_id: user.id }).eq("id", inv.id);
    redirect("/workspace");
  }
  const { data: team } = await db.from("campus_teams").select("id, max_members").eq("id", inv.teamId).maybeSingle();
  if (!team) redirect("/workspace");
  if (!(await hasRoom(team.id, team.max_members))) redirect(`/workspace/invite/${inv.token}?full=1`);
  await joinAs(team.id, user.id, inv.role);
  await db.from("campus_team_invites").update({ status: "accepted", decided_at: now, user_id: user.id }).eq("id", inv.id);
  redirect(`/workspace/${team.id}`);
}

// Add someone as an active member, reusing their old row if they were in before (so earlier credit stays).
async function joinAs(teamId: string, userId: string, role: ProjectRole) {
  const db = createAdminClient();
  const now = new Date().toISOString();
  const { data: before } = await db.from("campus_team_members").select("role, status").eq("team_id", teamId).eq("user_id", userId).maybeSingle();
  if (before?.status === "active") return;
  const row = { status: "active", role: before?.role === "owner" ? "owner" : role, joined_at: now, left_at: null, terms_accepted_at: now };
  if (before) await db.from("campus_team_members").update(row).eq("team_id", teamId).eq("user_id", userId);
  else await db.from("campus_team_members").insert({ team_id: teamId, user_id: userId, ...row });
}

// The shareable link: switch on (making a fresh link), off, or replace it so old copies stop working.
export async function setInviteLink(fd: FormData) {
  const m = await manage(str(fd, "team_id", 40));
  if (!m) return;
  const mode = str(fd, "mode", 10);
  if (mode === "off") await m.db.from("campus_teams").update({ invite_link_on: false }).eq("id", m.team.id);
  else await m.db.from("campus_teams").update({ invite_link_on: true, invite_token: newToken() }).eq("id", m.team.id);
  refresh();
}

// Joining with the shareable link makes you a member straight away.
export async function joinWithLink(fd: FormData) {
  const user = await getCurrentUser();
  const token = str(fd, "token", 64);
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) redirect("/workspace");
  const db = createAdminClient();
  const { data: team } = await db.from("campus_teams").select("id, max_members, invite_link_on, status").eq("invite_token", token).maybeSingle();
  if (!team || !team.invite_link_on || !["open", "closed"].includes(team.status)) redirect("/workspace");
  if (!(await hasRoom(team.id, team.max_members))) redirect(`/workspace/join/${token}?full=1`);
  await joinAs(team.id, user.id, "member");
  redirect(`/workspace/${team.id}`);
}

// Change someone's role. Owner only for admins; admins can move people between member and guest.
export async function setRole(fd: FormData) {
  const m = await manage(str(fd, "team_id", 40));
  if (!m) return;
  const userId = str(fd, "user_id", 40);
  const role = toRole(str(fd, "role", 10));
  if (!INVITE_ROLES.includes(role) || userId === m.team.ownerId) return;
  const { data: target } = await m.db.from("campus_team_members").select("role").eq("team_id", m.team.id).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!target) return;
  if (!m.team.isOwner && (role === "admin" || target.role === "admin")) return;
  await m.db.from("campus_team_members").update({ role }).eq("team_id", m.team.id).eq("user_id", userId);
  refresh();
}

// Hand the project to another active member. The old owner stays on as an admin.
export async function transferOwnership(_prev: Result | null, fd: FormData): Promise<Result> {
  const m = await manage(str(fd, "team_id", 40));
  if (!m || !m.team.isOwner) return { error: "Only the owner can hand the project over." };
  const userId = str(fd, "user_id", 40);
  if (str(fd, "confirm", 20).toLowerCase() !== "transfer") return { error: "Type TRANSFER to confirm." };
  const { data: target } = await m.db.from("campus_team_members").select("user_id").eq("team_id", m.team.id).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!target) return { error: "Pick someone who is in the project." };
  await m.db.from("campus_team_members").update({ role: "admin" }).eq("team_id", m.team.id).eq("user_id", m.user.id);
  await m.db.from("campus_team_members").update({ role: "owner" }).eq("team_id", m.team.id).eq("user_id", userId);
  await m.db.from("campus_teams").update({ owner_id: userId, updated_at: new Date().toISOString() }).eq("id", m.team.id);
  refresh();
  return { ok: "Done. You're now an admin." };
}

// Delete the project and everything in it. Owner only, typed confirmation.
export async function deleteProject(_prev: Result | null, fd: FormData): Promise<Result> {
  const m = await manage(str(fd, "team_id", 40));
  if (!m || !m.team.isOwner) return { error: "Only the owner can delete the project." };
  if (str(fd, "confirm", 130) !== m.team.title) return { error: "Type the project's name exactly to confirm." };
  const { error } = await m.db.from("campus_teams").delete().eq("id", m.team.id).eq("owner_id", m.user.id);
  if (error) return { error: "Couldn't delete it. Try again." };
  redirect("/workspace");
}

// Student plan. A school address on the account confirms it straight away; otherwise we email a link to the school
// address, and people without one ask an admin.
export async function requestStudent(_prev: Result | null, fd: FormData): Promise<Result> {
  const user = await getCurrentUser();
  const current = await getPlan(user.id);
  if (current.plan !== "free") return { ok: `You're already on the ${PLAN_LIMITS[current.plan].label} plan.` };
  const school = str(fd, "school", 160);
  const schoolEmail = str(fd, "school_email", 254).toLowerCase();
  const note = str(fd, "note", 500);
  if (school.length < 2) return { error: "Enter the name of your school." };
  const db = createAdminClient();
  const now = new Date().toISOString();

  if (isSchoolEmail(user.email)) {
    await db.from("project_plans").upsert({ user_id: user.id, plan: "student", student_status: "verified", school, school_email: user.email.toLowerCase(), verified_at: now, updated_at: now });
    await applyPlanCaps(user.id, "student");
    refresh();
    return { ok: "Confirmed. You're on the Student plan." };
  }
  if (schoolEmail) {
    if (!EMAIL.test(schoolEmail) || !isSchoolEmail(schoolEmail)) return { error: "Use your school address (ending in .edu, .edu.ng, .ac.uk and so on), or leave it empty and ask us to check." };
    const token = newToken();
    await db.from("project_plans").upsert({ user_id: user.id, school, school_email: schoolEmail, school_token: token, school_token_expires_at: new Date(Date.now() + 2 * 864e5).toISOString(), student_status: "pending", note, updated_at: now });
    const { html, text } = render({
      preheader: "Confirm your school email to get the Student plan.",
      banner: "confirmation",
      heading: "Confirm your school email",
      blocks: [{ p: `Tap the button to confirm ${schoolEmail} and move your Etivio account to the free Student plan.` }, { p: "The link works for 2 days. If you didn't ask for this, ignore this email." }],
      cta: { label: "Confirm I'm a student", url: `${siteUrl()}/workspace/student/${token}` },
      reason: "You got this email because someone entered this address on Etivio to confirm they are a student.",
    });
    await sendEmail({ to: schoolEmail, subject: "Confirm your school email", html, text, kind: "student_confirm", userId: user.id, ref: token });
    refresh();
    return { ok: `We sent a link to ${schoolEmail}. Open it to confirm.` };
  }
  if (note.length < 10) return { error: "Tell us your course and year (or anything that helps us check), so an admin can approve you." };
  await db.from("project_plans").upsert({ user_id: user.id, school, note, student_status: "pending", updated_at: now });
  refresh();
  return { ok: "Sent. An admin will check and you'll get a notification." };
}
