"use server";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTeam } from "@/lib/data/campus-teams";
import { PLAN_LIMITS } from "@/lib/data/campus-teams-shared";
import { getPlan } from "@/lib/data/workspaces";
import { MSG_COLS, channelMessages, pinnedMessages, threadMessages, toMessages } from "@/lib/data/project-chat";
import { CHAT_MAX_FILES, CHAT_REACTIONS, channelName, mentionsIn, type ChatFile, type ChatMsg } from "@/lib/data/project-chat-shared";
import { keyFromUrl, objectSize } from "@/lib/r2";
import { moderate } from "@/lib/moderation";

// Project chat (migration 0095). Every write comes through here with the service role, after checking that the person
// is an active member of the project and may read the channel (guests only see channels they were added to).

type Result = { ok?: string; error?: string };
const UUID = /^[0-9a-f-]{36}$/i;
const str = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);

async function member(teamId: string) {
  if (!UUID.test(teamId)) return null;
  const user = await getCurrentUser();
  const team = await getTeam(teamId, user.id);
  if (!team || !team.isMember || !team.role) return null;
  return { user, team, db: createAdminClient() };
}

// The channel, if this person may read it. `manage` is true for project owners and admins, and for the person who
// started a private channel.
async function channelAccess(channelId: string) {
  if (!UUID.test(channelId)) return null;
  const db = createAdminClient();
  const { data: c } = await db.from("project_channels").select("id, team_id, name, private, is_general, archived, created_by").eq("id", channelId).maybeSingle();
  if (!c) return null;
  const a = await member(c.team_id);
  if (!a) return null;
  const { data: row } = await db.from("project_channel_members").select("member").eq("channel_id", c.id).eq("user_id", a.user.id).maybeSingle();
  if (!row?.member && (c.private || a.team.role === "guest")) return null;
  return { ...a, channel: c, manage: a.team.canManage || (c.private && c.created_by === a.user.id) };
}

async function messageAccess(messageId: string) {
  if (!UUID.test(messageId)) return null;
  const { data: m } = await createAdminClient().from("project_messages").select("id, channel_id, author_id, parent_id, deleted_at, pinned_at").eq("id", messageId).maybeSingle();
  if (!m) return null;
  const a = await channelAccess(m.channel_id);
  return a ? { ...a, message: m } : null;
}

const chatHref = (teamId: string, channel: string, thread?: string) => `/workspace/${teamId}?tab=chat&c=${encodeURIComponent(channel)}${thread ? `&t=${thread}` : ""}`;

// ---------------------------------------------------------------------------------------------------------------------
// Messages

export async function sendMessage(input: { channelId: string; parentId?: string | null; body: string; files?: ChatFile[] }): Promise<{ error?: string; message?: ChatMsg; held?: boolean }> {
  const a = await channelAccess(String(input.channelId));
  if (!a) return { error: "You can't post in this channel." };
  if (a.channel.archived) return { error: "This channel is archived." };
  const body = String(input.body ?? "").trim().slice(0, 5000);
  const wanted = (Array.isArray(input.files) ? input.files : []).slice(0, CHAT_MAX_FILES);
  if (!body && !wanted.length) return { error: "Write something first." };

  // Files must be ones uploaded through Etivio's project-work uploads; their size is read from storage, not trusted.
  const files: ChatFile[] = [];
  for (const f of wanted) {
    const key = keyFromUrl(String(f?.url ?? ""));
    if (!key || !key.startsWith("work/")) return { error: "One of the files didn't upload properly. Remove it and try again." };
    const size = (await objectSize(key)) ?? 0;
    files.push({ url: String(f.url), name: String(f.name ?? "file").slice(0, 200), size, type: String(f.type ?? "").slice(0, 100) });
  }
  const bytes = files.reduce((n, f) => n + f.size, 0);
  if (bytes) {
    const plan = await getPlan(a.team.ownerId);
    const { data: used } = await a.db.rpc("project_storage_used", { p_owner: a.team.ownerId });
    const limit = PLAN_LIMITS[plan.plan].storageGb * 1024 ** 3;
    if (Number(used ?? 0) + bytes > limit) return { error: `This project is out of file space (${PLAN_LIMITS[plan.plan].storageGb} GB on the ${PLAN_LIMITS[plan.plan].label} plan). Delete old files or upgrade.` };
  }

  let parentId: string | null = null;
  let parentAuthor: string | null = null;
  if (input.parentId) {
    const { data: p } = await a.db.from("project_messages").select("id, author_id, parent_id, channel_id").eq("id", String(input.parentId)).maybeSingle();
    if (!p || p.channel_id !== a.channel.id || p.parent_id) return { error: "That thread is gone." };
    parentId = p.id;
    parentAuthor = p.author_id;
  }

  const mod = await moderate("campus_team_post", a.user.id, [body], chatHref(a.team.id, a.channel.name));
  if (mod.error) return { error: mod.error };
  const { data: row, error } = await a.db
    .from("project_messages")
    .insert({ channel_id: a.channel.id, team_id: a.team.id, author_id: a.user.id, parent_id: parentId, body, files, files_bytes: bytes, hidden: mod.hold })
    .select(MSG_COLS)
    .single();
  if (error || !row) return { error: "Couldn't send. Try again." };
  await mod.record(row.id);
  await markReadNow(a.db, a.channel.id, a.user.id);
  if (!mod.hold) await notifyFor({ ...a, body, messageId: row.id, parentId, parentAuthor });
  const [message] = await toMessages([row], a.user.id);
  return { message, held: mod.hold };
}

// Mentions notify the person named (even in a muted channel); @channel notifies everyone who can read it and hasn't
// muted it; a thread reply notifies the person who started the thread and everyone who replied before.
async function notifyFor({ db, team, channel, user, body, parentId, parentAuthor }: NonNullable<Awaited<ReturnType<typeof channelAccess>>> & { body: string; messageId: string; parentId: string | null; parentAuthor: string | null }) {
  const { names, everyone } = mentionsIn(body);
  const [{ data: members }, { data: rows }, { data: me }] = await Promise.all([
    db.from("campus_team_members").select("user_id, role").eq("team_id", team.id).eq("status", "active"),
    db.from("project_channel_members").select("user_id, member, muted").eq("channel_id", channel.id),
    db.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
  ]);
  const chan = new Map((rows ?? []).map((r) => [r.user_id, r]));
  const readers = (members ?? []).filter((m) => chan.get(m.user_id)?.member || (!channel.private && m.role !== "guest")).map((m) => m.user_id);
  const { data: named } = names.length ? await db.from("profiles").select("id, username").in("username", names).in("id", readers) : { data: [] };
  const who = me?.full_name || "Someone";
  const excerpt = body.length > 140 ? `${body.slice(0, 137)}...` : body || "Sent a file";
  const href = chatHref(team.id, channel.name, parentId ?? undefined);
  const out = new Map<string, string>();
  for (const p of named ?? []) out.set(p.id, `${who} mentioned you in #${channel.name}`);
  if (everyone) for (const id of readers) if (!chan.get(id)?.muted && !out.has(id)) out.set(id, `${who} wrote to everyone in #${channel.name}`);
  if (parentId) {
    const { data: earlier } = await db.from("project_messages").select("author_id").eq("parent_id", parentId).limit(200);
    const thread = new Set([parentAuthor, ...(earlier ?? []).map((r) => r.author_id)].filter(Boolean) as string[]);
    for (const id of thread) if (readers.includes(id) && !chan.get(id)?.muted && !out.has(id)) out.set(id, `${who} replied in a thread in #${channel.name}`);
  }
  out.delete(user.id);
  if (out.size) await db.from("notifications").insert([...out].map(([user_id, title]) => ({ user_id, kind: "campus", title: `${title} · ${team.title}`.slice(0, 200), body: excerpt, href })));
}

export async function editMessage(input: { id: string; body: string }): Promise<Result> {
  const a = await messageAccess(String(input.id));
  if (!a || a.message.author_id !== a.user.id || a.message.deleted_at) return { error: "You can only edit your own messages." };
  const body = String(input.body ?? "").trim().slice(0, 5000);
  if (!body) return { error: "Write something, or delete the message instead." };
  const mod = await moderate("campus_team_post", a.user.id, [body], chatHref(a.team.id, a.channel.name));
  if (mod.error) return { error: mod.error };
  await a.db.from("project_messages").update({ body, edited_at: new Date().toISOString(), hidden: mod.hold }).eq("id", a.message.id);
  await mod.record(a.message.id);
  return { ok: "Saved." };
}

// Authors delete their own messages; project owners and admins can delete anyone's. A message that started a thread
// stays as "Message deleted" so its replies keep their place.
export async function deleteMessage(id: string): Promise<Result> {
  const a = await messageAccess(String(id));
  if (!a || (a.message.author_id !== a.user.id && !a.team.canManage)) return { error: "You can't delete this message." };
  await a.db.from("project_messages").update({ deleted_at: new Date().toISOString(), body: "", files: [], files_bytes: 0, reactions: {}, pinned_at: null }).eq("id", a.message.id);
  return { ok: "Deleted." };
}

export async function toggleReaction(id: string, emoji: string): Promise<Result> {
  if (!CHAT_REACTIONS.includes(emoji)) return { error: "Pick one of the reactions." };
  const a = await messageAccess(String(id));
  if (!a || a.message.deleted_at) return { error: "This message is gone." };
  await a.db.rpc("toggle_project_reaction", { p_message: a.message.id, p_user: a.user.id, p_emoji: emoji });
  return {};
}

// Any member of the channel can pin or unpin.
export async function togglePin(id: string): Promise<Result> {
  const a = await messageAccess(String(id));
  if (!a || a.message.deleted_at || a.message.parent_id) return { error: "This message can't be pinned." };
  const on = !a.message.pinned_at;
  await a.db.from("project_messages").update({ pinned_at: on ? new Date().toISOString() : null, pinned_by: on ? a.user.id : null }).eq("id", a.message.id);
  return { ok: on ? "Pinned." : "Unpinned." };
}

export async function loadThread(id: string) {
  const a = await messageAccess(String(id));
  if (!a) return null;
  return threadMessages(a.message.parent_id ?? a.message.id, a.user.id);
}

export async function loadOlder(channelId: string, before: string) {
  const a = await channelAccess(String(channelId));
  if (!a || Number.isNaN(Date.parse(before))) return { messages: [], more: false };
  return channelMessages(a.channel.id, a.user.id, before);
}

export async function loadPins(channelId: string) {
  const a = await channelAccess(String(channelId));
  return a ? pinnedMessages(a.channel.id, a.user.id) : [];
}

// Searches every channel of the project this person can read.
export async function searchChat(teamId: string, query: string) {
  const a = await member(String(teamId));
  const q = String(query ?? "").trim().slice(0, 100);
  if (!a || q.length < 2) return [];
  const { data: chans } = await a.db.from("project_channels").select("id, name, private").eq("team_id", a.team.id);
  const { data: rows } = chans?.length ? await a.db.from("project_channel_members").select("channel_id, member").eq("user_id", a.user.id).in("channel_id", chans.map((c) => c.id)) : { data: [] };
  const added = new Set((rows ?? []).filter((r) => r.member).map((r) => r.channel_id));
  const readable = (chans ?? []).filter((c) => added.has(c.id) || (!c.private && a.team.role !== "guest"));
  if (!readable.length) return [];
  const { data } = await a.db
    .from("project_messages")
    .select(MSG_COLS)
    .in("channel_id", readable.map((c) => c.id))
    .is("deleted_at", null)
    .ilike("body", `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`)
    .order("created_at", { ascending: false })
    .limit(40);
  const names = new Map(readable.map((c) => [c.id, c.name]));
  return (await toMessages(data ?? [], a.user.id)).map((m) => ({ ...m, channelName: names.get(m.channelId) ?? "" }));
}

async function markReadNow(db: ReturnType<typeof createAdminClient>, channelId: string, userId: string) {
  await db.from("project_channel_members").upsert({ channel_id: channelId, user_id: userId, last_read_at: new Date().toISOString() }, { onConflict: "channel_id,user_id", ignoreDuplicates: false });
}

export async function markRead(channelId: string) {
  const a = await channelAccess(String(channelId));
  if (a) await markReadNow(a.db, a.channel.id, a.user.id);
}

export async function setMuted(channelId: string, muted: boolean): Promise<Result> {
  const a = await channelAccess(String(channelId));
  if (!a) return { error: "Channel not found." };
  await a.db.from("project_channel_members").upsert({ channel_id: a.channel.id, user_id: a.user.id, muted: !!muted }, { onConflict: "channel_id,user_id" });
  refresh();
  return { ok: muted ? "Muted. You'll still hear about direct mentions." : "Unmuted." };
}

// ---------------------------------------------------------------------------------------------------------------------
// Channels

// Owners and admins add public channels; any member (not a guest) can start a private one, which only the people
// they add can see.
export async function createChannel(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await member(str(fd, "team_id", 40));
  if (!a) return { error: "Join the project first." };
  const isPrivate = fd.get("private") === "on";
  if (a.team.role === "guest") return { error: "Guests can't start channels." };
  if (!isPrivate && !a.team.canManage) return { error: "Only owners and admins add public channels. You can start a private one." };
  const name = channelName(str(fd, "name", 60));
  if (!name) return { error: "Give the channel a name, like design or research." };
  const topic = str(fd, "topic", 250);
  const mod = await moderate("campus_team_post", a.user.id, [name, topic], `/workspace/${a.team.id}?tab=chat`);
  if (mod.error) return { error: mod.error };
  const { count } = await a.db.from("project_channels").select("id", { count: "exact", head: true }).eq("team_id", a.team.id);
  if ((count ?? 0) >= 100) return { error: "A project can have up to 100 channels." };
  const { data: c, error } = await a.db.from("project_channels").insert({ team_id: a.team.id, name, topic, private: isPrivate, created_by: a.user.id }).select("id").single();
  if (error || !c) return { error: error?.code === "23505" ? `There's already a #${name}.` : "Couldn't create the channel. Try again." };
  await a.db.from("project_channel_members").insert({ channel_id: c.id, user_id: a.user.id, member: true });
  redirect(chatHref(a.team.id, name));
}

export async function updateChannel(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await channelAccess(str(fd, "channel_id", 40));
  if (!a || !a.manage) return { error: "Only owners, admins and whoever started it can change this channel." };
  const name = a.channel.is_general ? "general" : channelName(str(fd, "name", 60));
  if (!name) return { error: "Give the channel a name." };
  const topic = str(fd, "topic", 250);
  const mod = await moderate("campus_team_post", a.user.id, [name, topic], `/workspace/${a.team.id}?tab=chat`);
  if (mod.error) return { error: mod.error };
  const { error } = await a.db.from("project_channels").update({ name, topic }).eq("id", a.channel.id);
  if (error) return { error: error.code === "23505" ? `There's already a #${name}.` : "Couldn't save. Try again." };
  redirect(chatHref(a.team.id, name));
}

export async function archiveChannel(fd: FormData) {
  const a = await channelAccess(str(fd, "channel_id", 40));
  if (!a || !a.manage || a.channel.is_general) return;
  await a.db.from("project_channels").update({ archived: !a.channel.archived }).eq("id", a.channel.id);
  refresh();
}

export async function deleteChannel(fd: FormData) {
  const a = await channelAccess(str(fd, "channel_id", 40));
  if (!a || !a.manage || a.channel.is_general) return;
  if (str(fd, "confirm", 60) !== a.channel.name) return;
  await a.db.from("project_channels").delete().eq("id", a.channel.id);
  redirect(`/workspace/${a.team.id}?tab=chat`);
}

// Adds a project member to a private channel (or a guest to a public one).
export async function addToChannel(_prev: Result | null, fd: FormData): Promise<Result> {
  const a = await channelAccess(str(fd, "channel_id", 40));
  if (!a || !a.manage) return { error: "Only owners, admins and whoever started it can add people." };
  const userId = str(fd, "user_id", 40);
  if (!UUID.test(userId)) return { error: "Pick someone from the project." };
  const { data: m } = await a.db.from("campus_team_members").select("user_id").eq("team_id", a.team.id).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!m) return { error: "They need to be in the project first." };
  await a.db.from("project_channel_members").upsert({ channel_id: a.channel.id, user_id: userId, member: true }, { onConflict: "channel_id,user_id" });
  await a.db.from("notifications").insert({ user_id: userId, kind: "campus", title: `You were added to #${a.channel.name} · ${a.team.title}`.slice(0, 200), body: "", href: chatHref(a.team.id, a.channel.name) });
  refresh();
  return { ok: "Added." };
}

export async function removeFromChannel(fd: FormData) {
  const a = await channelAccess(str(fd, "channel_id", 40));
  const userId = str(fd, "user_id", 40);
  // People can always leave a private channel themselves.
  if (!a || (!a.manage && userId !== a.user.id) || !UUID.test(userId)) return;
  await a.db.from("project_channel_members").update({ member: false }).eq("channel_id", a.channel.id).eq("user_id", userId);
  if (userId === a.user.id && a.channel.private) redirect(`/workspace/${a.team.id}?tab=chat`);
  refresh();
}
