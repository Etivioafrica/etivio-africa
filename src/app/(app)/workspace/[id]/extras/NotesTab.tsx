"use client";
import { useMemo, useState } from "react";
import { Lock, Pin, Plus, Search, StickyNote, Trash2 } from "lucide-react";
import type { Note } from "@/lib/data/project-extras-shared";
import { deleteNote, saveNote, toggleNotePin } from "../../extras-actions";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// *bold*, _italic_, `code` and links inside a line.
function Inline({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<]+|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`)/g);
  return (
    <>
      {parts.map((s, i) =>
        i % 2 === 0 ? (
          s
        ) : /^https?:\/\//.test(s) ? (
          <a key={i} href={s} target="_blank" rel="noopener noreferrer nofollow ugc">
            {s}
          </a>
        ) : s.startsWith("*") ? (
          <b key={i}>{s.slice(1, -1)}</b>
        ) : s.startsWith("_") ? (
          <i key={i}>{s.slice(1, -1)}</i>
        ) : (
          <code key={i}>{s.slice(1, -1)}</code>
        ),
      )}
    </>
  );
}

// A note's body: paragraphs, "# " headings, "- " bullets and "1. " numbered lists.
function NoteBody({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const list = line.match(/^\s*(- |\* |\d+\. )/);
    if (list) {
      const ordered = /\d/.test(list[1]);
      const items: string[] = [];
      const same = ordered ? /^\s*\d+\. / : /^\s*(- |\* )/;
      while (i < lines.length && same.test(lines[i])) items.push(lines[i++].replace(/^\s*(- |\* |\d+\. )/, ""));
      i--;
      const Tag = ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={i}>
          {items.map((t, j) => (
            <li key={j}>
              <Inline text={t} />
            </li>
          ))}
        </Tag>,
      );
    } else if (line.startsWith("# ")) blocks.push(<h3 key={i}>{line.slice(2)}</h3>);
    else if (line.trim()) blocks.push(<p key={i}><Inline text={line} /></p>);
  }
  return <div className="et-px-note-body">{blocks}</div>;
}

type Props = { teamId: string; notes: Note[]; milestones: { id: string; title: string }[]; viewerId: string; canManage: boolean; canWrite: boolean };

export function NotesTab({ teamId, notes, milestones, viewerId, canManage, canWrite }: Props) {
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(notes[0]?.id ?? null);
  const [editing, setEditing] = useState<{ id?: string; title: string; body: string; private: boolean; milestoneId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? notes.filter((n) => `${n.title} ${n.body}`.toLowerCase().includes(s)) : notes;
  }, [notes, q]);
  const open = notes.find((n) => n.id === openId) ?? null;

  async function save() {
    if (!editing) return;
    setBusy(true);
    setError(null);
    const r = await saveNote({ teamId, id: editing.id, title: editing.title, body: editing.body, private: editing.private, milestoneId: editing.milestoneId || null });
    setBusy(false);
    if (r.error) return setError(r.error);
    if (r.id) setOpenId(r.id);
    setEditing(null);
  }

  return (
    <div className="et-px-notes">
      <aside className="et-card et-px-notes-list">
        <div className="et-px-notes-tools">
          <label className="et-px-search">
            <Search size={14} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes" aria-label="Search notes" />
          </label>
          {canWrite && (
            <button type="button" className="et-btn et-btn-primary et-btn-sm" onClick={() => (setEditing({ title: "", body: "", private: false, milestoneId: "" }), setError(null))}>
              <Plus size={14} /> New
            </button>
          )}
        </div>
        {shown.length === 0 && <p className="et-px-muted">{notes.length ? "No notes match." : "No notes yet."}</p>}
        <ul>
          {shown.map((n) => (
            <li key={n.id}>
              <button type="button" className={n.id === openId && !editing ? "is-on" : undefined} onClick={() => (setOpenId(n.id), setEditing(null))}>
                <span className="et-px-note-title">
                  {n.pinned && <Pin size={12} />}
                  {n.private && <Lock size={12} />}
                  {n.title || "Untitled"}
                </span>
                <small>{n.body.replace(/[#*_`]/g, "").slice(0, 80) || "No text"}</small>
                <small className="et-px-faint">
                  {n.authorName} · {when(n.updatedAt)}
                </small>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="et-card et-px-note">
        {editing ? (
          <div className="et-px-form">
            <input className="et-px-title-input" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="Title" maxLength={200} aria-label="Note title" autoFocus />
            <textarea
              value={editing.body}
              onChange={(e) => setEditing({ ...editing, body: e.target.value })}
              placeholder={"Write the note.\n\n# Heading\n- a list item\n*bold* _italic_ `code`"}
              rows={16}
              maxLength={50000}
              aria-label="Note"
            />
            <div className="et-px-row">
              {milestones.length > 0 && (
                <select value={editing.milestoneId} onChange={(e) => setEditing({ ...editing, milestoneId: e.target.value })} aria-label="File under a milestone">
                  <option value="">No milestone</option>
                  {milestones.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              )}
              <label className="et-px-check">
                <input type="checkbox" checked={editing.private} onChange={(e) => setEditing({ ...editing, private: e.target.checked })} /> Only me
              </label>
              <span className="et-px-grow" />
              <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="button" className="et-btn et-btn-primary et-btn-sm" onClick={save} disabled={busy}>
                {busy ? "Saving…" : "Save note"}
              </button>
            </div>
            {error && <p className="et-px-err">{error}</p>}
          </div>
        ) : open ? (
          <>
            <header className="et-px-note-head">
              <div>
                <h2>{open.title || "Untitled"}</h2>
                <small className="et-px-muted">
                  {open.private ? "Only you · " : ""}
                  {open.authorName}
                  {open.editorName ? `, edited by ${open.editorName}` : ""} · {when(open.updatedAt)}
                  {open.milestoneTitle ? ` · ${open.milestoneTitle}` : ""}
                </small>
                {open.hidden && <small className="et-tm-held">Waiting to be checked. Only you can see this.</small>}
              </div>
              {canWrite && (
                <div className="et-px-row">
                  <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={() => toggleNotePin(open.id)}>
                    <Pin size={14} /> {open.pinned ? "Unpin" : "Pin"}
                  </button>
                  <button
                    type="button"
                    className="et-btn et-btn-ghost et-btn-sm"
                    onClick={() => setEditing({ id: open.id, title: open.title, body: open.body, private: open.private, milestoneId: open.milestoneId ?? "" })}
                  >
                    Edit
                  </button>
                  {(open.authorId === viewerId || canManage) && (
                    <button
                      type="button"
                      className="et-px-icon"
                      aria-label="Delete note"
                      title="Delete note"
                      onClick={async () => {
                        if (!confirm("Delete this note?")) return;
                        const r = await deleteNote(open.id);
                        if (r.error) setError(r.error);
                        else setOpenId(notes.find((n) => n.id !== open.id)?.id ?? null);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              )}
            </header>
            <NoteBody text={open.body} />
            {error && <p className="et-px-err">{error}</p>}
          </>
        ) : (
          <div className="et-px-empty">
            <StickyNote size={24} />
            <b>Notes for the team</b>
            <span>Meeting notes, decisions, research, how-tos. Pin the important ones, or mark a note Only me.</span>
          </div>
        )}
      </section>
    </div>
  );
}
