"use client";
import { useActionState, useMemo, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { FileUp, MailCheck, Send, UserPlus } from "lucide-react";

export type AddStudentsState = { ok?: string; error?: string; bad?: string[] } | null;
type Course = { id: string; title: string };

const EMAIL = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

// Add people to a course by email: paste a list or load a CSV. Used in Teach › Students › Add students (the tutor's
// own courses) and Admin › Courses › Students (any course). The server does the real parsing; the count here is a
// preview.
export function AddStudentsForm({
  courses,
  initialCourse,
  action,
}: {
  courses: Course[];
  initialCourse?: string;
  action: (prev: AddStudentsState, fd: FormData) => Promise<AddStudentsState>;
}) {
  const [state, run] = useActionState<AddStudentsState, FormData>(action, null);
  const [list, setList] = useState("");
  const [fileNote, setFileNote] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const count = useMemo(() => new Set((list.match(EMAIL) ?? []).map((e) => e.toLowerCase())).size, [list]);

  return (
    <form action={run} className="et-card et-card-pad et-as-form">
      <div className="et-field">
        <label htmlFor="as-course">Course</label>
        <select id="as-course" name="course_id" defaultValue={initialCourse ?? courses[0]?.id} required>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      <div className="et-field">
        <div className="et-as-label">
          <label htmlFor="as-list">Students</label>
          <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={() => file.current?.click()}>
            <FileUp size={14} /> Load a CSV
          </button>
          <input
            ref={file}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const text = await f.text();
              setList((cur) => (cur.trim() ? `${cur.trim()}\n${text}` : text));
              setFileNote(`Loaded ${f.name}.`);
              e.target.value = "";
            }}
          />
        </div>
        <textarea
          id="as-list"
          name="list"
          rows={10}
          value={list}
          onChange={(e) => setList(e.target.value)}
          placeholder={"ada@example.com\nTunde Bello, tunde@example.com\nchioma@example.com, Chioma Eze"}
        />
        <small>
          One person per line. A name is optional: put it before or after the email. You can paste straight from a spreadsheet.
          {fileNote ? ` ${fileNote}` : ""} <b>{count ? `${count} ${count === 1 ? "email" : "emails"} found.` : ""}</b>
        </small>
      </div>

      <div className="et-field">
        <label htmlFor="as-note">Message to include (optional)</label>
        <textarea id="as-note" name="note" rows={3} maxLength={1000} placeholder="e.g. Thanks for joining my Saturday class. All our lessons are now on Etivio." />
        <small>Shown in the email to people who don&apos;t have an Etivio account yet.</small>
      </div>

      <label className="et-check">
        <input type="checkbox" name="notify" defaultChecked />
        <span>
          Email them now. People already on Etivio get a &ldquo;You&apos;re enrolled&rdquo; email. Everyone else gets a link to create their free account, and the
          course appears as soon as they sign up with that email.
        </span>
      </label>

      {state?.error && <p className="et-flash et-flash-err">{state.error}</p>}
      {state?.ok && (
        <p className="et-flash et-flash-ok">
          <MailCheck size={15} /> {state.ok}
        </p>
      )}
      {!!state?.bad?.length && (
        <p className="et-flash et-flash-err">
          {state.bad.length} {state.bad.length === 1 ? "line has" : "lines have"} no email and {state.bad.length === 1 ? "was" : "were"} skipped: {state.bad.slice(0, 5).join(" · ")}
          {state.bad.length > 5 ? " …" : ""}
        </p>
      )}
      <AddButton count={count} />
    </form>
  );
}

function AddButton({ count }: { count: number }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="et-btn et-btn-primary" disabled={pending || !count}>
      <UserPlus size={15} /> {pending ? "Adding…" : count ? `Add ${count} ${count === 1 ? "student" : "students"}` : "Add students"}
    </button>
  );
}

// "Email everyone who hasn't joined again", under the list of invites.
export function ResendInvites({ courseId, waiting, resend }: { courseId: string; waiting: number; resend: (courseId: string) => Promise<{ ok?: string; error?: string }> }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  if (!waiting) return null;
  return (
    <span className="et-as-resend">
      <button
        type="button"
        className="et-btn et-btn-ghost et-btn-sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await resend(courseId);
            setMsg(r.ok ?? r.error ?? null);
          })
        }
      >
        <Send size={14} /> {pending ? "Sending…" : `Remind ${waiting} who haven't joined`}
      </button>
      {msg && <small>{msg}</small>}
    </span>
  );
}
