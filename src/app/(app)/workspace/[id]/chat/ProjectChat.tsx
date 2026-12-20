"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, BellOff, FileText, Hash, Lock, MessageSquareText, Paperclip, Pencil, Pin, Search, Send, SmilePlus, Trash2, X } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Avatar } from "@/components/dash/Avatar";
import { listen } from "@/lib/supabase/realtime";
import { uploadFile } from "@/lib/upload-client";
import { CHAT_MAX_FILES, CHAT_REACTIONS, fileSize, type ChatChannel, type ChatFile, type ChatMsg, type ChatPerson } from "@/lib/data/project-chat-shared";
import { deleteMessage, editMessage, loadOlder, loadPins, loadThread, markRead, searchChat, sendMessage, setMuted, toggleReaction, togglePin } from "../../chat-actions";

type Raw = {
  id: string;
  channel_id: string;
  parent_id: string | null;
  author_id: string | null;
  body: string;
  files: ChatFile[];
  reactions: Record<string, string[]>;
  reply_count: number;
  last_reply_at: string | null;
  hidden: boolean;
  edited_at: string | null;
  deleted_at: string | null;
  pinned_at: string | null;
  created_at: string;
};

type Props = {
  teamId: string;
  viewerId: string;
  canManage: boolean;
  channels: ChatChannel[];
  current: ChatChannel;
  initial: ChatMsg[];
  more: boolean;
  people: ChatPerson[];
  openThread: string | null;
  // Server-rendered forms: add a channel, and this channel's settings (only for people who may change it).
  addChannel: React.ReactNode;
  channelSettings: React.ReactNode;
};

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const dayOf = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(Date.now() - 86400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
};

export function ProjectChat(p: Props) {
  const router = useRouter();
  const people = useMemo(() => new Map(p.people.map((x) => [x.id, x])), [p.people]);
  const [channels, setChannels] = useState(p.channels);
  const [messages, setMessages] = useState(p.initial);
  const [more, setMore] = useState(p.more);
  const [thread, setThread] = useState<{ parent: ChatMsg; replies: ChatMsg[] } | null>(null);
  const [panel, setPanel] = useState<"pins" | "search" | null>(null);
  const [pins, setPins] = useState<ChatMsg[]>([]);
  const [results, setResults] = useState<(ChatMsg & { channelName: string })[] | null>(null);
  const [typing, setTyping] = useState<Record<string, number>>({});
  const [muted, setMutedState] = useState(p.current.muted);
  const live = useRef<RealtimeChannel | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const threadId = thread?.parent.id ?? null;
  const threadRef = useRef<string | null>(null);
  threadRef.current = threadId;

  const fromRaw = useCallback(
    (r: Raw): ChatMsg => ({
      id: r.id,
      channelId: r.channel_id,
      parentId: r.parent_id,
      authorId: r.author_id,
      authorName: (r.author_id && people.get(r.author_id)?.name) || "Etivio member",
      authorAvatar: (r.author_id && people.get(r.author_id)?.avatar) || null,
      body: r.deleted_at ? "" : r.body,
      files: r.deleted_at ? [] : (r.files ?? []),
      reactions: r.deleted_at ? {} : (r.reactions ?? {}),
      replyCount: r.reply_count,
      lastReplyAt: r.last_reply_at,
      hidden: r.hidden,
      edited: !!r.edited_at,
      deleted: !!r.deleted_at,
      pinned: !!r.pinned_at && !r.deleted_at,
      createdAt: r.created_at,
    }),
    [people],
  );

  const upsert = (list: ChatMsg[], m: ChatMsg) => {
    const i = list.findIndex((x) => x.id === m.id);
    if (m.deleted && m.replyCount === 0) return i < 0 ? list : list.filter((x) => x.id !== m.id);
    if (i < 0) return [...list, m];
    const next = list.slice();
    next[i] = m;
    return next;
  };

  // Live: new and changed messages for every channel of the project this person can read (row level security
  // filters them), plus who is typing.
  useEffect(
    () =>
      listen(
        (supabase) => {
          const ch = supabase
            .channel(`project-chat:${p.teamId}`)
            .on("postgres_changes", { event: "*", schema: "public", table: "project_messages", filter: `team_id=eq.${p.teamId}` }, (payload) => {
              if (payload.eventType === "DELETE") return;
              const m = fromRaw(payload.new as Raw);
              if (m.channelId !== p.current.id) {
                if (payload.eventType === "INSERT" && !m.parentId && m.authorId !== p.viewerId) setChannels((cs) => cs.map((c) => (c.id === m.channelId ? { ...c, unread: c.unread + 1 } : c)));
                return;
              }
              if (m.parentId) {
                if (m.parentId === threadRef.current) setThread((t) => (t ? { ...t, replies: upsert(t.replies, m) } : t));
                return;
              }
              setMessages((list) => upsert(list, m));
              if (m.id === threadRef.current) setThread((t) => (t ? { ...t, parent: m } : t));
              if (payload.eventType === "INSERT" && m.authorId !== p.viewerId && document.visibilityState === "visible") void markRead(p.current.id);
            })
            .on("broadcast", { event: "typing" }, ({ payload }) => {
              if (payload?.channelId !== p.current.id || payload.userId === p.viewerId) return;
              setTyping((t) => ({ ...t, [payload.userId]: Date.now() }));
            })
            .subscribe();
          live.current = ch;
          return ch;
        },
        { pauseWhenHidden: true, onResume: () => router.refresh() },
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.teamId, p.current.id],
  );

  // Opening a channel marks it read; typing dots fade after 4 seconds.
  useEffect(() => {
    void markRead(p.current.id);
  }, [p.current.id]);
  useEffect(() => {
    const t = setInterval(() => setTyping((x) => Object.fromEntries(Object.entries(x).filter(([, at]) => Date.now() - at < 4000))), 1500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);
  useEffect(() => {
    if (p.openThread) void openThread(p.openThread);
  }, [p.openThread]);

  const lastTyping = useRef(0);
  const onTyping = () => {
    if (Date.now() - lastTyping.current < 2500) return;
    lastTyping.current = Date.now();
    void live.current?.send({ type: "broadcast", event: "typing", payload: { channelId: p.current.id, userId: p.viewerId } });
  };

  async function openThread(id: string) {
    const t = await loadThread(id);
    if (t?.parent) {
      setThread({ parent: t.parent, replies: t.replies });
      setPanel(null);
    }
  }

  async function older() {
    const first = messages[0];
    if (!first) return;
    const r = await loadOlder(p.current.id, first.createdAt);
    setMessages((list) => [...r.messages.filter((m) => !list.some((x) => x.id === m.id)), ...list]);
    setMore(r.more);
  }

  async function showPins() {
    if (panel === "pins") return setPanel(null);
    setThread(null);
    setPanel("pins");
    setPins(await loadPins(p.current.id));
  }

  const typers = Object.keys(typing)
    .map((id) => people.get(id)?.name?.split(" ")[0])
    .filter(Boolean);

  const tools = { viewerId: p.viewerId, canManage: p.canManage, people, onThread: openThread, archived: p.current.archived };

  return (
    <div className={`et-pc${thread || panel ? " has-side" : ""}`}>
      <aside className="et-pc-chans" aria-label="Channels">
        <div className="et-pc-chans-head">
          <b>Channels</b>
        </div>
        <nav>
          {channels
            .filter((c) => !c.archived)
            .map((c) => (
              <Link key={c.id} href={`/workspace/${p.teamId}?tab=chat&c=${encodeURIComponent(c.name)}`} className={`et-pc-chan${c.id === p.current.id ? " is-on" : ""}${c.unread && c.id !== p.current.id ? " is-unread" : ""}`}>
                {c.private ? <Lock size={13} /> : <Hash size={13} />}
                <span>{c.name}</span>
                {c.muted && <BellOff size={12} className="et-pc-dim" />}
                {c.unread > 0 && c.id !== p.current.id && <em>{c.unread > 99 ? "99+" : c.unread}</em>}
              </Link>
            ))}
        </nav>
        {p.addChannel}
        {channels.some((c) => c.archived) && (
          <details className="et-pc-archived">
            <summary>Archived</summary>
            {channels
              .filter((c) => c.archived)
              .map((c) => (
                <Link key={c.id} href={`/workspace/${p.teamId}?tab=chat&c=${encodeURIComponent(c.name)}`} className={`et-pc-chan${c.id === p.current.id ? " is-on" : ""}`}>
                  <Hash size={13} />
                  <span>{c.name}</span>
                </Link>
              ))}
          </details>
        )}
      </aside>

      <section className="et-pc-main">
        <header className="et-pc-head">
          <div className="et-pc-title">
            <h2>
              {p.current.private ? <Lock size={15} /> : <Hash size={15} />}
              {p.current.name}
            </h2>
            {p.current.topic && <p>{p.current.topic}</p>}
          </div>
          <div className="et-pc-head-tools">
            <SearchBox teamId={p.teamId} onResults={(r) => (setResults(r), setThread(null), setPanel(r ? "search" : null))} />
            <button type="button" className={`et-pc-icon${panel === "pins" ? " is-on" : ""}`} onClick={showPins} aria-label="Pinned messages" title="Pinned messages">
              <Pin size={16} />
            </button>
            <button
              type="button"
              className="et-pc-icon"
              title={muted ? "Unmute channel" : "Mute channel"}
              aria-label={muted ? "Unmute channel" : "Mute channel"}
              onClick={async () => {
                setMutedState(!muted);
                await setMuted(p.current.id, !muted);
              }}
            >
              {muted ? <BellOff size={16} /> : <Bell size={16} />}
            </button>
            {p.channelSettings}
          </div>
        </header>

        <div className="et-pc-msgs">
          {more && (
            <button type="button" className="et-btn et-btn-sm et-pc-older" onClick={older}>
              Load earlier messages
            </button>
          )}
          {messages.length === 0 && (
            <div className="et-pc-empty">
              <Hash size={22} />
              <b>This is the start of #{p.current.name}</b>
              <span>Say hello, share a file or @mention someone.</span>
            </div>
          )}
          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const newDay = !prev || dayOf(prev.createdAt) !== dayOf(m.createdAt);
            const grouped = !newDay && prev && prev.authorId === m.authorId && !prev.deleted && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;
            return (
              <div key={m.id}>
                {newDay && (
                  <div className="et-pc-day">
                    <span>{dayOf(m.createdAt)}</span>
                  </div>
                )}
                <Message m={m} grouped={!!grouped} {...tools} />
              </div>
            );
          })}
          <div ref={bottom} />
        </div>
        <div className="et-pc-typing" aria-live="polite">
          {typers.length ? `${typers.slice(0, 3).join(", ")} ${typers.length === 1 ? "is" : "are"} typing…` : ""}
        </div>
        {p.current.archived ? (
          <p className="et-pc-note">This channel is archived. You can read it, but not post.</p>
        ) : (
          <Composer
            channelId={p.current.id}
            placeholder={`Message #${p.current.name}`}
            people={p.people}
            onTyping={onTyping}
            onSent={(m) => setMessages((list) => upsert(list, m))}
          />
        )}
      </section>

      {thread ? (
        <aside className="et-pc-side" aria-label="Thread">
          <header>
            <b>Thread</b>
            <button type="button" className="et-pc-icon" onClick={() => setThread(null)} aria-label="Close thread">
              <X size={16} />
            </button>
          </header>
          <div className="et-pc-msgs">
            <Message m={thread.parent} grouped={false} {...tools} inThread />
            <div className="et-pc-day">
              <span>
                {thread.replies.length} {thread.replies.length === 1 ? "reply" : "replies"}
              </span>
            </div>
            {thread.replies.map((m) => (
              <Message key={m.id} m={m} grouped={false} {...tools} inThread />
            ))}
          </div>
          {!p.current.archived && !thread.parent.deleted && (
            <Composer channelId={p.current.id} parentId={thread.parent.id} placeholder="Reply…" people={p.people} onTyping={onTyping} onSent={(m) => setThread((t) => (t ? { ...t, replies: upsert(t.replies, m) } : t))} />
          )}
        </aside>
      ) : panel === "pins" ? (
        <aside className="et-pc-side" aria-label="Pinned messages">
          <header>
            <b>Pinned in #{p.current.name}</b>
            <button type="button" className="et-pc-icon" onClick={() => setPanel(null)} aria-label="Close">
              <X size={16} />
            </button>
          </header>
          <div className="et-pc-msgs">{pins.length ? pins.map((m) => <Message key={m.id} m={m} grouped={false} {...tools} inThread />) : <p className="et-pc-note">Nothing pinned yet. Pin a message from its menu.</p>}</div>
        </aside>
      ) : panel === "search" && results ? (
        <aside className="et-pc-side" aria-label="Search results">
          <header>
            <b>
              {results.length} result{results.length === 1 ? "" : "s"}
            </b>
            <button type="button" className="et-pc-icon" onClick={() => setPanel(null)} aria-label="Close">
              <X size={16} />
            </button>
          </header>
          <div className="et-pc-msgs">
            {results.map((m) => (
              <Link key={m.id} className="et-pc-result" href={`/workspace/${p.teamId}?tab=chat&c=${encodeURIComponent(m.channelName)}${m.parentId ? `&t=${m.parentId}` : ""}`}>
                <small>
                  #{m.channelName} · {m.authorName} · {dayOf(m.createdAt)} {hhmm(m.createdAt)}
                </small>
                <span>{m.body}</span>
              </Link>
            ))}
            {!results.length && <p className="et-pc-note">No messages match.</p>}
          </div>
        </aside>
      ) : null}
    </div>
  );
}

function SearchBox({ teamId, onResults }: { teamId: string; onResults: (r: (ChatMsg & { channelName: string })[] | null) => void }) {
  const [q, setQ] = useState("");
  return (
    <form
      className="et-pc-search"
      role="search"
      onSubmit={async (e) => {
        e.preventDefault();
        onResults(q.trim().length >= 2 ? await searchChat(teamId, q) : null);
      }}
    >
      <Search size={14} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chat" aria-label="Search this project's chat" maxLength={100} />
    </form>
  );
}

// Message text: @mentions are highlighted and links are clickable.
function Body({ text, people }: { text: string; people: Map<string, ChatPerson> }) {
  const usernames = useMemo(() => new Set([...people.values()].map((x) => x.username?.toLowerCase()).filter(Boolean)), [people]);
  const parts = text.split(/(https?:\/\/[^\s<]+|@[a-zA-Z0-9_.]{2,40})/g);
  return (
    <p className="et-pc-body">
      {parts.map((s, i) =>
        /^https?:\/\//.test(s) ? (
          <a key={i} href={s} target="_blank" rel="noopener noreferrer nofollow ugc">
            {s}
          </a>
        ) : s.startsWith("@") && (usernames.has(s.slice(1).toLowerCase()) || ["@channel", "@here", "@everyone"].includes(s.toLowerCase())) ? (
          <mark key={i} className="et-pc-mention">
            {s}
          </mark>
        ) : (
          s
        ),
      )}
    </p>
  );
}

function Message({
  m,
  grouped,
  viewerId,
  canManage,
  people,
  onThread,
  inThread,
  archived,
}: {
  m: ChatMsg;
  grouped: boolean;
  viewerId: string;
  canManage: boolean;
  people: Map<string, ChatPerson>;
  onThread: (id: string) => void;
  inThread?: boolean;
  archived: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [picker, setPicker] = useState(false);
  const [draft, setDraft] = useState(m.body);
  const [error, setError] = useState<string | null>(null);
  const mine = m.authorId === viewerId;

  if (m.deleted)
    return (
      <div className="et-pc-msg is-deleted">
        <div className="et-pc-gutter" />
        <div className="et-pc-content">
          <p className="et-pc-body">Message deleted</p>
          {!inThread && m.replyCount > 0 && (
            <button type="button" className="et-pc-replies" onClick={() => onThread(m.id)}>
              {m.replyCount} {m.replyCount === 1 ? "reply" : "replies"}
            </button>
          )}
        </div>
      </div>
    );

  return (
    <div className={`et-pc-msg${grouped ? " is-grouped" : ""}${m.pinned ? " is-pinned" : ""}`}>
      <div className="et-pc-gutter">{grouped ? <time>{hhmm(m.createdAt)}</time> : <Avatar src={m.authorAvatar} initial={m.authorName.charAt(0)} seed={m.authorId ?? m.id} className="et-pc-av" />}</div>
      <div className="et-pc-content">
        {!grouped && (
          <div className="et-pc-meta">
            <b>{m.authorName}</b>
            <time>{hhmm(m.createdAt)}</time>
            {m.pinned && (
              <span className="et-pc-pinned">
                <Pin size={11} /> Pinned
              </span>
            )}
          </div>
        )}
        {editing ? (
          <form
            className="et-pc-edit"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await editMessage({ id: m.id, body: draft });
              if (r.error) return setError(r.error);
              setEditing(false);
            }}
          >
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={5000} aria-label="Edit message" autoFocus />
            <div>
              <button type="button" className="et-btn et-btn-sm" onClick={() => (setEditing(false), setDraft(m.body))}>
                Cancel
              </button>
              <button type="submit" className="et-btn et-btn-sm et-btn-primary">
                Save
              </button>
            </div>
          </form>
        ) : (
          m.body && (
            <>
              <Body text={m.body} people={people} />
              {m.edited && <small className="et-pc-dim"> (edited)</small>}
            </>
          )
        )}
        {m.files.length > 0 && (
          <div className="et-pc-files">
            {m.files.map((f) =>
              f.type.startsWith("image/") ? (
                <a key={f.url} href={f.url} target="_blank" rel="noopener noreferrer" className="et-pc-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.url} alt={f.name} loading="lazy" />
                </a>
              ) : (
                <a key={f.url} href={f.url} target="_blank" rel="noopener noreferrer" className="et-pc-file" download={f.name}>
                  <FileText size={18} />
                  <span>
                    <b>{f.name}</b>
                    <small>{fileSize(f.size)}</small>
                  </span>
                </a>
              ),
            )}
          </div>
        )}
        {m.hidden && <small className="et-tm-held">Waiting to be checked. Only you can see this.</small>}
        {Object.keys(m.reactions).length > 0 && (
          <div className="et-pc-reacts">
            {Object.entries(m.reactions).map(([e, ids]) => (
              <button
                key={e}
                type="button"
                className={ids.includes(viewerId) ? "is-mine" : undefined}
                onClick={() => toggleReaction(m.id, e)}
                title={ids.map((id) => people.get(id)?.name ?? "Someone").join(", ")}
                disabled={archived}
              >
                {e} <span>{ids.length}</span>
              </button>
            ))}
          </div>
        )}
        {!inThread && m.replyCount > 0 && (
          <button type="button" className="et-pc-replies" onClick={() => onThread(m.id)}>
            <MessageSquareText size={13} /> {m.replyCount} {m.replyCount === 1 ? "reply" : "replies"}
            {m.lastReplyAt && <small> · last {hhmm(m.lastReplyAt)}</small>}
          </button>
        )}
        {error && <small className="et-pc-err">{error}</small>}
      </div>
      {!archived && !editing && (
        <div className="et-pc-tools">
          <button type="button" onClick={() => setPicker(!picker)} aria-label="Add reaction" title="React">
            <SmilePlus size={15} />
          </button>
          {!inThread && !m.parentId && (
            <button type="button" onClick={() => onThread(m.id)} aria-label="Reply in thread" title="Reply in thread">
              <MessageSquareText size={15} />
            </button>
          )}
          {!m.parentId && (
            <button type="button" onClick={async () => setError((await togglePin(m.id)).error ?? null)} aria-label={m.pinned ? "Unpin" : "Pin"} title={m.pinned ? "Unpin" : "Pin"}>
              <Pin size={15} />
            </button>
          )}
          {mine && m.body && (
            <button type="button" onClick={() => setEditing(true)} aria-label="Edit" title="Edit">
              <Pencil size={15} />
            </button>
          )}
          {(mine || canManage) && (
            <button
              type="button"
              onClick={async () => {
                if (confirm("Delete this message?")) setError((await deleteMessage(m.id)).error ?? null);
              }}
              aria-label="Delete"
              title="Delete"
            >
              <Trash2 size={15} />
            </button>
          )}
          {picker && (
            <div className="et-pc-picker" role="menu">
              {CHAT_REACTIONS.map((e) => (
                <button key={e} type="button" onClick={() => (setPicker(false), toggleReaction(m.id, e))} aria-label={`React ${e}`}>
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

type Pending = { id: string; name: string; progress: number; file?: ChatFile; error?: string };

function Composer({ channelId, parentId, placeholder, people, onTyping, onSent }: { channelId: string; parentId?: string; placeholder: string; people: ChatPerson[]; onTyping: () => void; onSent: (m: ChatMsg) => void }) {
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<Pending[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [mention, setMention] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    if (mention === null) return [];
    const q = mention.toLowerCase();
    const list = people.filter((x) => x.username && (x.username.toLowerCase().startsWith(q) || x.name.toLowerCase().includes(q))).slice(0, 6);
    return "channel".startsWith(q) ? [...list, { id: "channel", name: "Everyone in this channel", username: "channel", avatar: null, role: "" }] : list;
  }, [mention, people]);

  function onInput(v: string) {
    setBody(v);
    onTyping();
    const caret = box.current?.selectionStart ?? v.length;
    const m = v.slice(0, caret).match(/(^|\s)@([a-zA-Z0-9_.]{0,40})$/);
    setMention(m ? m[2] : null);
  }

  function pickMention(username: string) {
    const caret = box.current?.selectionStart ?? body.length;
    const before = body.slice(0, caret).replace(/@([a-zA-Z0-9_.]{0,40})$/, `@${username} `);
    setBody(before + body.slice(caret));
    setMention(null);
    box.current?.focus();
  }

  async function addFiles(list: FileList | null) {
    if (!list) return;
    const picked = [...list].slice(0, CHAT_MAX_FILES - files.length);
    for (const f of picked) {
      const id = crypto.randomUUID();
      setFiles((x) => [...x, { id, name: f.name, progress: 0 }]);
      uploadFile("work", f, f.name, { onProgress: (progress) => setFiles((x) => x.map((p) => (p.id === id ? { ...p, progress } : p))) })
        .then((u) => setFiles((x) => x.map((p) => (p.id === id ? { ...p, progress: 100, file: { url: u.url, name: u.name, size: u.size, type: u.type } } : p))))
        .catch((e: Error) => setFiles((x) => x.map((p) => (p.id === id ? { ...p, error: e.message } : p))));
    }
    if (picker.current) picker.current.value = "";
  }

  const uploading = files.some((f) => !f.file && !f.error);

  async function send() {
    const ready = files.filter((f) => f.file).map((f) => f.file!);
    if ((!body.trim() && !ready.length) || uploading || sending) return;
    setSending(true);
    setError(null);
    const r = await sendMessage({ channelId, parentId: parentId ?? null, body, files: ready });
    setSending(false);
    if (r.error) return setError(r.error);
    if (r.message) onSent(r.message);
    if (r.held) setError("Sent. It shows to the team once it has been checked.");
    setBody("");
    setFiles([]);
  }

  return (
    <div className="et-pc-compose">
      {matches.length > 0 && (
        <ul className="et-pc-mentions" role="listbox">
          {matches.map((x) => (
            <li key={x.id}>
              <button type="button" onMouseDown={(e) => (e.preventDefault(), pickMention(x.username!))}>
                <b>@{x.username}</b> <span>{x.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <div className="et-pc-pending">
          {files.map((f) => (
            <span key={f.id} className={f.error ? "is-err" : undefined} title={f.error}>
              <FileText size={13} />
              {f.name}
              {f.error ? " · failed" : !f.file ? ` · ${f.progress}%` : ""}
              <button type="button" onClick={() => setFiles((x) => x.filter((p) => p.id !== f.id))} aria-label={`Remove ${f.name}`}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="et-pc-compose-row">
        <button type="button" className="et-pc-icon" onClick={() => picker.current?.click()} aria-label="Attach files" title="Attach files (up to 25 MB each)" disabled={files.length >= CHAT_MAX_FILES}>
          <Paperclip size={17} />
        </button>
        <input ref={picker} type="file" multiple hidden onChange={(e) => addFiles(e.target.files)} />
        <textarea
          ref={box}
          value={body}
          rows={1}
          maxLength={5000}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => onInput(e.target.value)}
          onPaste={(e) => e.clipboardData.files.length && addFiles(e.clipboardData.files)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (matches.length && mention !== null) pickMention(matches[0].username!);
              else void send();
            }
            if (e.key === "Escape") setMention(null);
          }}
        />
        <button type="button" className="et-btn et-btn-primary et-pc-send" onClick={send} disabled={sending || uploading} aria-label="Send">
          <Send size={15} />
        </button>
      </div>
      {error && <small className="et-pc-err">{error}</small>}
    </div>
  );
}
