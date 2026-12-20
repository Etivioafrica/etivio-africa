// Project chat types and helpers that both the server and the browser use (no server imports here).

export type ChatFile = { url: string; name: string; size: number; type: string };

export type ChatMsg = {
  id: string;
  channelId: string;
  parentId: string | null;
  authorId: string | null;
  authorName: string;
  authorAvatar: string | null;
  body: string;
  files: ChatFile[];
  reactions: Record<string, string[]>;
  replyCount: number;
  lastReplyAt: string | null;
  hidden: boolean;
  edited: boolean;
  deleted: boolean;
  pinned: boolean;
  createdAt: string;
};

export type ChatChannel = {
  id: string;
  name: string;
  topic: string;
  private: boolean;
  isGeneral: boolean;
  archived: boolean;
  createdBy: string | null;
  unread: number;
  muted: boolean;
};

export type ChatPerson = { id: string; name: string; username: string | null; avatar: string | null; role: string };

export const CHAT_REACTIONS = ["👍", "❤️", "😂", "🎉", "👀", "🙏"];
export const CHAT_MAX_FILES = 6;

// Channel names are lowercase words joined by dashes, like Slack: "Design Team!" becomes "design-team".
export function channelName(raw: string) {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|-+$/g, "")
    .slice(0, 40);
}

// @usernames in a message, plus whether it says @channel (or @here / @everyone).
export function mentionsIn(body: string) {
  const names = new Set<string>();
  let everyone = false;
  for (const m of body.matchAll(/(^|[^\w@])@([a-zA-Z0-9_.]{2,40})/g)) {
    const n = m[2].toLowerCase().replace(/\.+$/, "");
    if (n === "channel" || n === "here" || n === "everyone") everyone = true;
    else names.add(n);
  }
  return { names: [...names], everyone };
}

export const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
