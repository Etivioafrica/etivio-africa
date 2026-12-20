// Project chat types and helpers that both the server and the browser use (no server imports here).

export type ChatFile = { url: string; name: string; size: number; type: string };

export type ChatMsg = {
  id: string;
  authorId: string | null;
  authorName: string;
  authorAvatar: string | null;
  body: string;
  files: ChatFile[];
  reactions: Record<string, string[]>;
  hidden: boolean;
  edited: boolean;
  deleted: boolean;
  createdAt: string;
};

export type ChatPerson = { id: string; name: string; username: string | null; avatar: string | null };

export const CHAT_REACTIONS = ["👍", "❤️", "😂", "🎉", "👀", "🙏"];
export const CHAT_MAX_FILES = 6;
export const CHAT_EVERYONE = "channel";

// Who a message mentions. Mentions are written "@Full Name" (as picked from the list) or "@username";
// "@channel" (or @here / @everyone) means everyone in the project.
export function mentionsIn(body: string, people: ChatPerson[]) {
  const lower = body.toLowerCase();
  const ids = people.filter((p) => lower.includes(`@${p.name.toLowerCase()}`) || (p.username && new RegExp(`(^|[^\\w@])@${p.username.toLowerCase()}\\b`).test(lower))).map((p) => p.id);
  const everyone = /(^|[^\w@])@(channel|here|everyone)\b/i.test(body);
  return { ids, everyone };
}

export const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
