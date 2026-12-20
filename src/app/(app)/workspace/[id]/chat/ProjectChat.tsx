"use client";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AtSign, CheckCheck, Download, FileText, Mic, Paperclip, Pencil, Send, SmilePlus, Square, Trash2, X } from "lucide-react";
import { Avatar } from "@/components/dash/Avatar";
import { listen } from "@/lib/supabase/realtime";
import { uploadFile } from "@/lib/upload-client";
import { CHAT_MAX_FILES, CHAT_REACTIONS, fileSize, type ChatFile, type ChatMsg, type ChatPerson } from "@/lib/data/project-chat-shared";
import { deleteMessage, editMessage, loadOlder, markRead, sendMessage, toggleReaction } from "../../chat-actions";

type Raw = { id: string; author_id: string | null; body: string; files: ChatFile[]; reactions: Record<string, string[]>; hidden: boolean; edited_at: string | null; deleted_at: string | null; created_at: string };

type Props = {
  teamId: string;
  teamTitle: string;
  viewerId: string;
  canManage: boolean;
  initial: ChatMsg[];
  more: boolean;
  reads: Record<string, string>;
  people: ChatPerson[];
};

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

export function ProjectChat(p: Props) {
  const router = useRouter();
  const people = useMemo(() => new Map(p.people.map((x) => [x.id, x])), [p.people]);
  const [messages, setMessages] = useState(p.initial);
  const [more, setMore] = useState(p.more);
  const [reads, setReads] = useState(p.reads);
  const list = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  // Fill the screen below the project header, so the message box always sits at the bottom of the window.
  useEffect(() => {
    const fit = () => {
      const el = root.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.height = `${Math.max(360, window.innerHeight - top - 20)}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const fromRaw = (r: Raw): ChatMsg => ({
    id: r.id,
    authorId: r.author_id,
    authorName: (r.author_id && people.get(r.author_id)?.name) || "Etivio member",
    authorAvatar: (r.author_id && people.get(r.author_id)?.avatar) || null,
    body: r.body,
    files: r.files ?? [],
    reactions: r.reactions ?? {},
    hidden: r.hidden,
    edited: !!r.edited_at,
    deleted: !!r.deleted_at,
    createdAt: r.created_at,
  });

  const upsert = (m: ChatMsg) =>
    setMessages((all) => {
      const i = all.findIndex((x) => x.id === m.id);
      if (m.deleted) return all.filter((x) => x.id !== m.id);
      if (i < 0) return [...all, m];
      const next = all.slice();
      next[i] = m;
      return next;
    });

  // Live: new and changed messages, and read positions ("Seen by"). Row level security keeps both to members.
  useEffect(
    () =>
      listen(
        (supabase) =>
          supabase
            .channel(`project-chat:${p.teamId}`)
            .on("postgres_changes", { event: "*", schema: "public", table: "project_messages", filter: `team_id=eq.${p.teamId}` }, (payload) => {
              if (payload.eventType === "DELETE") return;
              const m = fromRaw(payload.new as Raw);
              upsert(m);
              if (payload.eventType === "INSERT" && m.authorId !== p.viewerId && document.visibilityState === "visible") void markRead(p.teamId);
            })
            .on("postgres_changes", { event: "*", schema: "public", table: "project_chat_reads", filter: `team_id=eq.${p.teamId}` }, (payload) => {
              const r = payload.new as { user_id?: string; last_read_at?: string };
              if (r.user_id && r.last_read_at) setReads((x) => ({ ...x, [r.user_id!]: r.last_read_at! }));
            })
            .subscribe(),
        { pauseWhenHidden: true, onResume: () => (router.refresh(), void markRead(p.teamId)) },
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.teamId],
  );

  useEffect(() => {
    void markRead(p.teamId);
  }, [p.teamId]);

  // Stay at the bottom as messages arrive, unless the person has scrolled up to read.
  useEffect(() => {
    if (stick.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages]);

  async function older() {
    const first = messages[0];
    if (!first) return;
    const el = list.current;
    const from = el ? el.scrollHeight - el.scrollTop : 0;
    const r = await loadOlder(p.teamId, first.createdAt);
    stick.current = false;
    setMessages((all) => [...r.messages.filter((m) => !all.some((x) => x.id === m.id)), ...all]);
    setMore(r.more);
    requestAnimationFrame(() => el && (el.scrollTop = el.scrollHeight - from));
  }

  const seenBy = (m: ChatMsg) => p.people.filter((x) => x.id !== p.viewerId && reads[x.id] && reads[x.id] >= m.createdAt);

  return (
    <div className="et-pc" ref={root}>
      <div
        className="et-pc-msgs"
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {more && (
          <button type="button" className="et-btn et-btn-sm et-pc-older" onClick={older}>
            Load earlier messages
          </button>
        )}
        {messages.length === 0 && (
          <div className="et-pc-empty">
            <b>Start the conversation</b>
            <span>Say hello, share a file or @mention someone in {p.teamTitle}.</span>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || dayOf(prev.createdAt) !== dayOf(m.createdAt);
          const grouped = !newDay && !!prev && prev.authorId === m.authorId && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;
          return (
            <Fragment key={m.id}>
              {newDay && (
                <div className="et-pc-day">
                  <span>{dayOf(m.createdAt)}</span>
                </div>
              )}
              <Message m={m} grouped={grouped} viewerId={p.viewerId} canManage={p.canManage} people={p.people} seen={m.authorId === p.viewerId ? seenBy(m) : null} />
            </Fragment>
          );
        })}
      </div>
      <Composer
        teamId={p.teamId}
        placeholder={`Message the ${p.teamTitle} team`}
        people={p.people}
        viewerId={p.viewerId}
        onSent={(m) => {
          stick.current = true;
          upsert(m);
        }}
      />
    </div>
  );
}

// Message text: *bold*, _italic_, `code`, links, and @mentions (yours and @channel stand out).
function Body({ text, people, viewerId }: { text: string; people: ChatPerson[]; viewerId: string }) {
  const tokens = useMemo(() => {
    const names = people
      .flatMap((x) => [x.name, x.username].filter(Boolean).map((n) => ({ n: n as string, id: x.id })))
      .sort((a, b) => b.n.length - a.n.length);
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const mention = names.length ? `@(?:${names.map((x) => esc(x.n)).join("|")}|channel|here|everyone)` : "@(?:channel|here|everyone)";
    return { re: new RegExp(`(https?:\\/\\/[^\\s<]+|${mention}|\\*[^*\\n]+\\*|_[^_\\n]+_|\`[^\`\\n]+\`)`, "gi"), names };
  }, [people]);

  const parts = text.split(tokens.re);
  return (
    <p className="et-pc-body">
      {parts.map((s, i) => {
        if (i % 2 === 0) return s;
        if (/^https?:\/\//i.test(s))
          return (
            <a key={i} href={s} target="_blank" rel="noopener noreferrer nofollow ugc">
              {s}
            </a>
          );
        if (s.startsWith("@")) {
          const who = tokens.names.find((x) => x.n.toLowerCase() === s.slice(1).toLowerCase());
          const loud = !who || who.id === viewerId;
          return (
            <mark key={i} className={`et-pc-mention${loud ? " is-loud" : ""}`}>
              {s}
            </mark>
          );
        }
        if (s.startsWith("*")) return <b key={i}>{s.slice(1, -1)}</b>;
        if (s.startsWith("_")) return <i key={i}>{s.slice(1, -1)}</i>;
        return <code key={i}>{s.slice(1, -1)}</code>;
      })}
    </p>
  );
}

function Message({ m, grouped, viewerId, canManage, people, seen }: { m: ChatMsg; grouped: boolean; viewerId: string; canManage: boolean; people: ChatPerson[]; seen: ChatPerson[] | null }) {
  const [editing, setEditing] = useState(false);
  const [picker, setPicker] = useState(false);
  const [draft, setDraft] = useState(m.body);
  const [error, setError] = useState<string | null>(null);
  // Shown straight away after an edit or delete, until the live update arrives.
  const [saved, setSaved] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const mine = m.authorId === viewerId;
  const text = saved !== null && saved !== m.body ? saved : m.body;
  const name = (id: string) => people.find((x) => x.id === id)?.name ?? "Someone";

  if (gone) return null;
  return (
    <div className={`et-pc-msg${grouped ? " is-grouped" : ""}`}>
      <div className="et-pc-gutter">{!grouped && <Avatar src={m.authorAvatar} initial={m.authorName.charAt(0)} seed={m.authorId ?? m.id} className="et-pc-av" />}</div>
      <div className="et-pc-content">
        {!grouped && (
          <div className="et-pc-meta">
            <b>{m.authorName}</b>
            <time>{hhmm(m.createdAt)}</time>
          </div>
        )}
        {editing ? (
          <form
            className="et-pc-edit"
            onSubmit={async (e) => {
              e.preventDefault();
              const before = text;
              setSaved(draft.trim());
              setEditing(false);
              setError(null);
              const r = await editMessage({ id: m.id, body: draft });
              if (r.error) {
                setSaved(before);
                setError(r.error);
              }
            }}
          >
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={5000} aria-label="Edit message" autoFocus />
            <div>
              <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={() => (setEditing(false), setDraft(text))}>
                Cancel
              </button>
              <button type="submit" className="et-btn et-btn-sm et-btn-primary">
                Save
              </button>
            </div>
          </form>
        ) : (
          text && (
            <div className="et-pc-text">
              <Body text={text} people={people} viewerId={viewerId} />
              {(m.edited || text !== m.body) && <small className="et-pc-dim">(edited)</small>}
            </div>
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
              ) : f.type.startsWith("audio/") || f.url.includes("/voice/") ? (
                <audio key={f.url} className="et-pc-audio" src={f.url} controls preload="metadata" />
              ) : (
                <div key={f.url} className="et-pc-file">
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className="et-pc-file-main">
                    <FileText size={20} />
                    <span>
                      <b>{f.name}</b>
                      <small>{fileSize(f.size)} · Click to preview</small>
                    </span>
                  </a>
                  <a href={f.url} download={f.name} className="et-pc-icon" aria-label={`Download ${f.name}`} title="Download">
                    <Download size={17} />
                  </a>
                </div>
              ),
            )}
          </div>
        )}
        {m.hidden && <small className="et-tm-held">Waiting to be checked. Only you can see this.</small>}
        {Object.keys(m.reactions).length > 0 && (
          <div className="et-pc-reacts">
            {Object.entries(m.reactions).map(([e, ids]) => (
              <button key={e} type="button" className={ids.includes(viewerId) ? "is-mine" : undefined} onClick={() => toggleReaction(m.id, e)} title={ids.map(name).join(", ")}>
                {e} <span>{ids.length}</span>
              </button>
            ))}
            <button type="button" className="et-pc-react-add" onClick={() => setPicker(!picker)} aria-label="Add reaction">
              <SmilePlus size={15} />
            </button>
          </div>
        )}
        {seen && (
          <small className="et-pc-seen" title={seen.length ? `Seen by ${seen.map((x) => x.name).join(", ")}` : undefined}>
            <CheckCheck size={14} /> {seen.length ? `Seen by ${seen.length}` : "Sent"}
          </small>
        )}
        {error && <small className="et-pc-err">{error}</small>}
      </div>
      {!editing && (
        <div className="et-pc-tools">
          <button type="button" onClick={() => setPicker(!picker)} aria-label="Add reaction" title="React">
            <SmilePlus size={15} />
          </button>
          {mine && text && (
            <button type="button" onClick={() => (setDraft(text), setEditing(true))} aria-label="Edit" title="Edit">
              <Pencil size={15} />
            </button>
          )}
          {(mine || canManage) && (
            <button
              type="button"
              onClick={async () => {
                if (!confirm("Delete this message?")) return;
                setGone(true);
                const r = await deleteMessage(m.id);
                if (r.error) {
                  setGone(false);
                  setError(r.error);
                }
              }}
              aria-label="Delete"
              title="Delete"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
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
  );
}

type Pending = { id: string; name: string; progress: number; file?: ChatFile; error?: string };

function Composer({ teamId, placeholder, people, viewerId, onSent }: { teamId: string; placeholder: string; people: ChatPerson[]; viewerId: string; onSent: (m: ChatMsg) => void }) {
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<Pending[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [mention, setMention] = useState<string | null>(null);
  const [recording, setRecording] = useState<{ rec: MediaRecorder; started: number } | null>(null);
  const [secs, setSecs] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    if (mention === null) return [];
    const q = mention.toLowerCase();
    const list: { id: string; label: string; insert: string; sub: string }[] = people
      .filter((x) => x.id !== viewerId && (x.name.toLowerCase().includes(q) || x.username?.toLowerCase().startsWith(q)))
      .slice(0, 6)
      .map((x) => ({ id: x.id, label: x.name, insert: x.name, sub: x.username ? `@${x.username}` : "" }));
    if ("channel".startsWith(q) || "everyone".startsWith(q)) list.push({ id: "channel", label: "channel", insert: "channel", sub: "Everyone in the project" });
    return list;
  }, [mention, people, viewerId]);

  function onInput(v: string) {
    setBody(v);
    const caret = box.current?.selectionStart ?? v.length;
    const m = v.slice(0, caret).match(/(^|\s)@([^\s@]{0,30})$/);
    setMention(m ? m[2] : null);
  }

  function pickMention(insert: string) {
    const caret = box.current?.selectionStart ?? body.length;
    const before = body.slice(0, caret).replace(/@([^\s@]{0,30})$/, `@${insert} `);
    setBody(before + body.slice(caret));
    setMention(null);
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(before.length, before.length);
    });
  }

  function startMention() {
    const el = box.current;
    const caret = el?.selectionStart ?? body.length;
    const pre = body.slice(0, caret);
    const add = pre && !/\s$/.test(pre) ? " @" : "@";
    const next = pre + add + body.slice(caret);
    setBody(next);
    setMention("");
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pre.length + add.length, pre.length + add.length);
    });
  }

  function upload(kind: "work" | "voice", f: Blob, name: string) {
    const id = crypto.randomUUID();
    setFiles((x) => [...x, { id, name, progress: 0 }]);
    uploadFile(kind, f, name, { onProgress: (progress) => setFiles((x) => x.map((p) => (p.id === id ? { ...p, progress } : p))) })
      .then((u) => setFiles((x) => x.map((p) => (p.id === id ? { ...p, progress: 100, file: { url: u.url, name: u.name, size: u.size, type: u.type } } : p))))
      .catch((e: Error) => setFiles((x) => x.map((p) => (p.id === id ? { ...p, error: e.message } : p))));
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    for (const f of [...list].slice(0, CHAT_MAX_FILES - files.length)) upload("work", f, f.name);
    if (picker.current) picker.current.value = "";
  }

  // Voice notes: record in the browser, then upload like any file.
  async function toggleRecording() {
    if (recording) return recording.rec.stop();
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(null);
        const type = rec.mimeType || "audio/webm";
        const blob = new Blob(chunks, { type });
        if (blob.size) upload("voice", blob, `Voice note.${type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm"}`);
      };
      rec.start();
      setSecs(0);
      setRecording({ rec, started: Date.now() });
    } catch {
      setError("Couldn't use your microphone. Allow it in the browser and try again.");
    }
  }
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setSecs(Math.floor((Date.now() - recording.started) / 1000)), 500);
    return () => clearInterval(t);
  }, [recording]);

  const uploading = files.some((f) => !f.file && !f.error);

  async function send() {
    const ready = files.filter((f) => f.file).map((f) => f.file!);
    if ((!body.trim() && !ready.length) || uploading || sending) return;
    setSending(true);
    setError(null);
    const r = await sendMessage({ teamId, body, files: ready });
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
              <button type="button" onMouseDown={(e) => (e.preventDefault(), pickMention(x.insert))}>
                <b>{x.id === "channel" ? "@channel" : x.label}</b> <span>{x.sub}</span>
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
      <textarea
        ref={box}
        value={body}
        rows={2}
        maxLength={5000}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onInput(e.target.value)}
        onPaste={(e) => e.clipboardData.files.length > 0 && addFiles(e.clipboardData.files)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (matches.length && mention !== null) pickMention(matches[0].insert);
            else void send();
          }
          if (e.key === "Escape") setMention(null);
        }}
      />
      <div className="et-pc-compose-bar">
        <button type="button" className="et-pc-icon" onClick={() => picker.current?.click()} aria-label="Attach files" title="Attach files (up to 25 MB each)" disabled={files.length >= CHAT_MAX_FILES}>
          <Paperclip size={18} />
        </button>
        <input ref={picker} type="file" multiple hidden onChange={(e) => addFiles(e.target.files)} />
        <button type="button" className="et-pc-icon" onClick={startMention} aria-label="Mention someone" title="Mention someone">
          <AtSign size={18} />
        </button>
        <span className="et-pc-hint">{recording ? `Recording ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")} · tap stop to add it` : "*bold* _italic_ `code` · Shift+Enter for a new line"}</span>
        {error && <small className="et-pc-err">{error}</small>}
        {body.trim() || files.length ? (
          <button type="button" className="et-pc-send" onClick={send} disabled={sending || uploading} aria-label="Send" title="Send">
            <Send size={17} />
          </button>
        ) : (
          <button type="button" className={`et-pc-mic${recording ? " is-on" : ""}`} onClick={toggleRecording} aria-label={recording ? "Stop recording" : "Record a voice note"} title={recording ? "Stop" : "Voice note"}>
            {recording ? <Square size={15} /> : <Mic size={18} />}
          </button>
        )}
      </div>
    </div>
  );
}
