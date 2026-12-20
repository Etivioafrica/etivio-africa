import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/database.types";
import type { ChatChannel, ChatFile, ChatMsg, ChatPerson } from "./project-chat-shared";

// Project chat (migration 0095). Reads use the service role after the caller has checked that the viewer is an
// active member of the project; channel access follows the same rule as the database's can_read_project_channel().

export const PAGE = 50;

type MsgRow = {
  id: string;
  channel_id: string;
  parent_id: string | null;
  author_id: string | null;
  body: string;
  files: Json;
  reactions: Json;
  reply_count: number;
  last_reply_at: string | null;
  hidden: boolean;
  edited_at: string | null;
  deleted_at: string | null;
  pinned_at: string | null;
  created_at: string;
};
export const MSG_COLS = "id, channel_id, parent_id, author_id, body, files, reactions, reply_count, last_reply_at, hidden, edited_at, deleted_at, pinned_at, created_at";

const asFiles = (j: Json): ChatFile[] =>
  Array.isArray(j)
    ? j.flatMap((f) => (f && typeof f === "object" && !Array.isArray(f) && typeof f.url === "string" ? [{ url: f.url, name: String(f.name ?? "file"), size: Number(f.size ?? 0), type: String(f.type ?? "") }] : []))
    : [];
const asReactions = (j: Json): Record<string, string[]> =>
  j && typeof j === "object" && !Array.isArray(j) ? Object.fromEntries(Object.entries(j).flatMap(([k, v]) => (Array.isArray(v) && v.length ? [[k, v.map(String)]] : []))) : {};

export async function toMessages(rows: MsgRow[], viewerId: string): Promise<ChatMsg[]> {
  const ids = [...new Set(rows.map((r) => r.author_id).filter(Boolean) as string[])];
  const { data } = ids.length ? await createAdminClient().from("profiles").select("id, full_name, avatar_url").in("id", ids) : { data: [] };
  const who = new Map((data ?? []).map((p) => [p.id, p]));
  return rows
    .filter((r) => !r.hidden || r.author_id === viewerId)
    .filter((r) => !r.deleted_at || r.reply_count > 0)
    .map((r) => ({
      id: r.id,
      channelId: r.channel_id,
      parentId: r.parent_id,
      authorId: r.author_id,
      authorName: (r.author_id && who.get(r.author_id)?.full_name) || "Etivio member",
      authorAvatar: (r.author_id && who.get(r.author_id)?.avatar_url) || null,
      body: r.deleted_at ? "" : r.body,
      files: r.deleted_at ? [] : asFiles(r.files),
      reactions: r.deleted_at ? {} : asReactions(r.reactions),
      replyCount: r.reply_count,
      lastReplyAt: r.last_reply_at,
      hidden: r.hidden,
      edited: !!r.edited_at,
      deleted: !!r.deleted_at,
      pinned: !!r.pinned_at && !r.deleted_at,
      createdAt: r.created_at,
    }));
}

type ChannelRow = { id: string; name: string; topic: string; private: boolean; is_general: boolean; archived: boolean; created_by: string | null };

// Every channel of a project this person may read, with their read position, mute switch and unread count.
export async function channelsFor(teamId: string, viewerId: string, role: string, since: string | null): Promise<ChatChannel[]> {
  const db = createAdminClient();
  const { data: rows } = await db.from("project_channels").select("id, name, topic, private, is_general, archived, created_by").eq("team_id", teamId).order("is_general", { ascending: false }).order("name");
  const all = (rows ?? []) as ChannelRow[];
  const { data: mine } = all.length ? await db.from("project_channel_members").select("channel_id, member, muted, last_read_at").eq("user_id", viewerId).in("channel_id", all.map((c) => c.id)) : { data: [] };
  const own = new Map((mine ?? []).map((m) => [m.channel_id, m]));
  const visible = all.filter((c) => own.get(c.id)?.member || (!c.private && role !== "guest"));
  const unread = await Promise.all(
    visible.map(async (c) => {
      if (c.archived) return 0;
      const after = own.get(c.id)?.last_read_at ?? since ?? new Date(0).toISOString();
      const { count } = await db
        .from("project_messages")
        .select("id", { count: "exact", head: true })
        .eq("channel_id", c.id)
        .is("parent_id", null)
        .is("deleted_at", null)
        .eq("hidden", false)
        .neq("author_id", viewerId)
        .gt("created_at", after);
      return count ?? 0;
    }),
  );
  return visible.map((c, i) => ({
    id: c.id,
    name: c.name,
    topic: c.topic,
    private: c.private,
    isGeneral: c.is_general,
    archived: c.archived,
    createdBy: c.created_by,
    unread: unread[i],
    muted: own.get(c.id)?.muted ?? false,
  }));
}

export async function channelMessages(channelId: string, viewerId: string, before?: string) {
  let q = createAdminClient().from("project_messages").select(MSG_COLS).eq("channel_id", channelId).is("parent_id", null).order("created_at", { ascending: false }).limit(PAGE);
  if (before) q = q.lt("created_at", before);
  const { data } = await q;
  const rows = (data ?? []) as MsgRow[];
  return { messages: (await toMessages(rows, viewerId)).reverse(), more: rows.length === PAGE };
}

export async function pinnedMessages(channelId: string, viewerId: string) {
  const { data } = await createAdminClient().from("project_messages").select(MSG_COLS).eq("channel_id", channelId).not("pinned_at", "is", null).is("deleted_at", null).order("pinned_at", { ascending: false }).limit(30);
  return toMessages((data ?? []) as MsgRow[], viewerId);
}

export async function threadMessages(parentId: string, viewerId: string) {
  const db = createAdminClient();
  const [{ data: parent }, { data: replies }] = await Promise.all([
    db.from("project_messages").select(MSG_COLS).eq("id", parentId).maybeSingle(),
    db.from("project_messages").select(MSG_COLS).eq("parent_id", parentId).order("created_at").limit(300),
  ]);
  if (!parent) return null;
  const [p] = await toMessages([parent as MsgRow], viewerId);
  return { parent: p ?? null, replies: (await toMessages((replies ?? []) as MsgRow[], viewerId)).filter((r) => !r.deleted) };
}

// Who is in a private channel (or added to a public one), for its members list.
export async function channelPeople(channelId: string) {
  const { data } = await createAdminClient().from("project_channel_members").select("user_id").eq("channel_id", channelId).eq("member", true);
  return (data ?? []).map((r) => r.user_id);
}

export type ChatPeople = ChatPerson[];
