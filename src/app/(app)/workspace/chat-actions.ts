"use server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTeam } from "@/lib/data/campus-teams";
import { PLAN_LIMITS } from "@/lib/data/campus-teams-shared";
import { getPlan } from "@/lib/data/workspaces";
import { MSG_COLS, chatMessages, toMessages } from "@/lib/data/project-chat";
import { CHAT_MAX_FILES, CHAT_REACTIONS, mentionsIn, type ChatFile, type ChatMsg } from "@/lib/data/project-chat-shared";
import { keyFromUrl, objectSize } from "@/lib/r2";
import { moderate } from "@/lib/moderation";

// Project chat (migration 0095). Every write comes through here with the service role, after checking that the person
// is an active member of the project.

type Result = { ok?: string; error?: string };
const UUID = /^[0-9a-f-]{36}$/i;

async function member(teamId: string) {
  if (!UUID.test(teamId)) return null;
  const user = await getCurrentUser();
  const team = await getTeam(teamId, user.id);
  if (!team || !team.isMember) return null;
  return { user, team, db: createAdminClient() };
}

async function messageAccess(messageId: string) {
  if (!UUID.test(messageId)) return null;
  const { data: m } = await createAdminClient().from("project_messages").select("id, team_id, author_id, deleted_at").eq("id", messageId).maybeSingle();
  if (!m || m.deleted_at) return null;
  const a = await member(m.team_id);
  return a ? { ...a, message: m } : null;
}

const chatHref = (teamId: string) => `/workspace/${teamId}`;

async function markReadNow(db: ReturnType<typeof createAdminClient>, teamId: string, userId: string) {
  await db.from("project_chat_reads").upsert({ team_id: teamId, user_id: userId, last_read_at: new Date().toISOString() }, { onConflict: "team_id,user_id" });
}

export async function sendMessage(input: { teamId: string; body: string; files?: ChatFile[] }): Promise<{ error?: string; message?: ChatMsg; held?: boolean }> {
  const a = await member(String(input.teamId));
  if (!a) return { error: "Join the project to chat." };
  const body = String(input.body ?? "").trim().slice(0, 5000);
  const wanted = (Array.isArray(input.files) ? input.files : []).slice(0, CHAT_MAX_FILES);
  if (!body && !wanted.length) return { error: "Write something first." };

  // Files must be ones uploaded through Etivio's project-work uploads; their size is read from storage, not trusted.
  const files: ChatFile[] = [];
  for (const f of wanted) {
    const key = keyFromUrl(String(f?.url ?? ""));
    if (!key || !(key.startsWith("work/") || key.startsWith("voice/"))) return { error: "One of the files didn't upload properly. Remove it and try again." };
    const size = (await objectSize(key)) ?? 0;
    files.push({ url: String(f.url), name: String(f.name ?? "file").slice(0, 200), size, type: String(f.type ?? "").slice(0, 100) });
  }
  const bytes = files.reduce((n, f) => n + f.size, 0);
  if (bytes) {
    const plan = await getPlan(a.team.ownerId);
    const { data: used } = await a.db.rpc("project_storage_used", { p_owner: a.team.ownerId });
    const { label, storageGb } = PLAN_LIMITS[plan.plan];
    if (Number(used ?? 0) + bytes > storageGb * 1024 ** 3) return { error: `This project is out of file space (${storageGb} GB on the ${label} plan). Delete old files or upgrade.` };
  }

  const mod = await moderate("campus_team_post", a.user.id, [body], chatHref(a.team.id));
  if (mod.error) return { error: mod.error };
  const { data: row, error } = await a.db.from("project_messages").insert({ team_id: a.team.id, author_id: a.user.id, body, files, files_bytes: bytes, hidden: mod.hold }).select(MSG_COLS).single();
  if (error || !row) return { error: "Couldn't send. Try again." };
  await mod.record(row.id);
  await markReadNow(a.db, a.team.id, a.user.id);
  if (!mod.hold && body) await notifyMentions(a, body);
  const [message] = await toMessages([row], a.user.id);
  return { message, held: mod.hold };
}

// @Name notifies that person; @channel notifies everyone in the project.
async function notifyMentions({ db, team, user }: NonNullable<Awaited<ReturnType<typeof member>>>, body: string) {
  const { data: rows } = await db.from("campus_team_members").select("user_id").eq("team_id", team.id).eq("status", "active");
  const ids = (rows ?? []).map((r) => r.user_id);
  const { data: profiles } = ids.length ? await db.from("profiles").select("id, full_name, username").in("id", ids) : { data: [] };
  const people = (profiles ?? []).map((p) => ({ id: p.id, name: p.full_name || "", username: p.username, avatar: null })).filter((p) => p.name || p.username);
  const { ids: named, everyone } = mentionsIn(body, people);
  const me = (profiles ?? []).find((p) => p.id === user.id)?.full_name || "Someone";
  const targets = new Set(everyone ? ids : named);
  targets.delete(user.id);
  if (!targets.size) return;
  const excerpt = body.length > 140 ? `${body.slice(0, 137)}...` : body;
  await db.from("notifications").insert(
    [...targets].map((id) => ({ user_id: id, kind: "campus", title: `${me} ${named.includes(id) ? "mentioned you" : "wrote to everyone"} in ${team.title}`.slice(0, 200), body: excerpt, href: chatHref(team.id) })),
  );
}

export async function editMessage(input: { id: string; body: string }): Promise<Result> {
  const a = await messageAccess(String(input.id));
  if (!a || a.message.author_id !== a.user.id) return { error: "You can only edit your own messages." };
  const body = String(input.body ?? "").trim().slice(0, 5000);
  if (!body) return { error: "Write something, or delete the message instead." };
  const mod = await moderate("campus_team_post", a.user.id, [body], chatHref(a.team.id));
  if (mod.error) return { error: mod.error };
  await a.db.from("project_messages").update({ body, edited_at: new Date().toISOString(), hidden: mod.hold }).eq("id", a.message.id);
  await mod.record(a.message.id);
  return { ok: "Saved." };
}

// Authors delete their own messages; project owners and admins can delete anyone's.
export async function deleteMessage(id: string): Promise<Result> {
  const a = await messageAccess(String(id));
  if (!a || (a.message.author_id !== a.user.id && !a.team.canManage)) return { error: "You can't delete this message." };
  await a.db.from("project_messages").update({ deleted_at: new Date().toISOString(), body: "", files: [], files_bytes: 0, reactions: {} }).eq("id", a.message.id);
  return { ok: "Deleted." };
}

export async function toggleReaction(id: string, emoji: string): Promise<Result> {
  if (!CHAT_REACTIONS.includes(emoji)) return { error: "Pick one of the reactions." };
  const a = await messageAccess(String(id));
  if (!a) return { error: "This message is gone." };
  await a.db.rpc("toggle_project_reaction", { p_message: a.message.id, p_user: a.user.id, p_emoji: emoji });
  return {};
}

export async function loadOlder(teamId: string, before: string) {
  const a = await member(String(teamId));
  if (!a || Number.isNaN(Date.parse(before))) return { messages: [], more: false };
  return chatMessages(a.team.id, a.user.id, before);
}

export async function markRead(teamId: string) {
  const a = await member(String(teamId));
  if (a) await markReadNow(a.db, a.team.id, a.user.id);
}
