import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/database.types";
import type { ChatFile, ChatMsg } from "./project-chat-shared";

// Project chat (migration 0095): one chat per project. Reads use the service role after the caller has checked that
// the viewer is an active member of the project.

export const PAGE = 60;
export const MSG_COLS = "id, author_id, body, files, reactions, hidden, edited_at, deleted_at, created_at";

type MsgRow = { id: string; author_id: string | null; body: string; files: Json; reactions: Json; hidden: boolean; edited_at: string | null; deleted_at: string | null; created_at: string };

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
    .filter((r) => (!r.hidden || r.author_id === viewerId) && !r.deleted_at)
    .map((r) => ({
      id: r.id,
      authorId: r.author_id,
      authorName: (r.author_id && who.get(r.author_id)?.full_name) || "Etivio member",
      authorAvatar: (r.author_id && who.get(r.author_id)?.avatar_url) || null,
      body: r.body,
      files: asFiles(r.files),
      reactions: asReactions(r.reactions),
      hidden: r.hidden,
      edited: !!r.edited_at,
      deleted: false,
      createdAt: r.created_at,
    }));
}

// The latest messages (oldest first), and whether there are earlier ones.
export async function chatMessages(teamId: string, viewerId: string, before?: string) {
  let q = createAdminClient().from("project_messages").select(MSG_COLS).eq("team_id", teamId).is("deleted_at", null).order("created_at", { ascending: false }).limit(PAGE);
  if (before) q = q.lt("created_at", before);
  const { data } = await q;
  const rows = (data ?? []) as MsgRow[];
  return { messages: (await toMessages(rows, viewerId)).reverse(), more: rows.length === PAGE };
}

// Where everyone has read up to, for "Seen by".
export async function chatReads(teamId: string) {
  const { data } = await createAdminClient().from("project_chat_reads").select("user_id, last_read_at").eq("team_id", teamId);
  return Object.fromEntries((data ?? []).map((r) => [r.user_id, r.last_read_at])) as Record<string, string>;
}
