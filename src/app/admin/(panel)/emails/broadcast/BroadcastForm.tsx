"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Send, TestTube2, Users } from "lucide-react";
import { confirmDialog } from "@/components/dash/dialogs";
import { countAudience, sendBroadcast, sendBroadcastTest, type Audience, type BroadcastState } from "./actions";

const AUDIENCES: { v: Audience; label: string; hint: string }[] = [
  { v: "everyone", label: "Everyone", hint: "Every active account." },
  { v: "students", label: "Students", hint: "People enrolled in at least one course." },
  { v: "tutors", label: "Tutors", hint: "Everyone who teaches on Etivio." },
  { v: "course", label: "One course", hint: "Students enrolled in the course you pick." },
  { v: "invited", label: "Invited, not joined", hint: "People added to a course by email who haven't signed up yet." },
  { v: "list", label: "Paste emails", hint: "Any addresses, including people without an account." },
];

// Admin › Emails › Send to a group: pick who, write it, send a test to yourself, then send.
export function BroadcastForm({ courses }: { courses: { id: string; title: string }[] }) {
  const [audience, setAudience] = useState<Audience>("everyone");
  const [courseId, setCourseId] = useState("");
  const [list, setList] = useState("");
  const [reach, setReach] = useState<{ count?: number; label?: string; error?: string } | null>(null);
  const [sent, send] = useActionState<BroadcastState, FormData>(sendBroadcast, null);
  const [tested, test] = useActionState<BroadcastState, FormData>(sendBroadcastTest, null);
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);

  // Re-count whenever the group changes (the pasted list waits for typing to pause).
  useEffect(() => {
    let live = true;
    if ((audience === "course" && !courseId) || (audience === "list" && !list.trim())) {
      Promise.resolve().then(() => live && setReach(null));
      return () => {
        live = false;
      };
    }
    const t = setTimeout(async () => {
      const r = await countAudience(audience, courseId, list).catch(() => ({ error: "Couldn't count the group." }));
      if (live) setReach(r);
    }, audience === "list" ? 500 : 0);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [audience, courseId, list]);

  useEffect(() => {
    if (sent?.ok) form.current?.reset();
  }, [sent]);

  const needsCourse = audience === "course";
  const allowsCourse = audience === "course" || audience === "invited";

  return (
    <form ref={form} className="et-card et-card-pad et-as-form" action={send}>
      <input type="hidden" name="audience" value={audience} />
      <div className="et-field">
        <label>Send to</label>
        <div className="et-seg" role="radiogroup" aria-label="Send to" style={{ flexWrap: "wrap" }}>
          {AUDIENCES.map((a) => (
            <button key={a.v} type="button" className={audience === a.v ? "is-on" : ""} onClick={() => setAudience(a.v)}>
              {a.label}
            </button>
          ))}
        </div>
        <small>{AUDIENCES.find((a) => a.v === audience)?.hint} People who turned off update emails in their settings are left out.</small>
      </div>

      {allowsCourse && (
        <div className="et-field">
          <label htmlFor="bc-course">{needsCourse ? "Course" : "Course (optional)"}</label>
          <select id="bc-course" name="course_id" value={courseId} onChange={(e) => setCourseId(e.target.value)} required={needsCourse}>
            <option value="">{needsCourse ? "Pick a course" : "Any course"}</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      )}
      {!allowsCourse && <input type="hidden" name="course_id" value="" />}

      {audience === "list" && (
        <div className="et-field">
          <label htmlFor="bc-list">Email addresses</label>
          <textarea id="bc-list" name="list" rows={6} value={list} onChange={(e) => setList(e.target.value)} placeholder={"ada@example.com\nTunde Bello, tunde@example.com"} />
          <small>One per line. A name next to the email is used in the greeting.</small>
        </div>
      )}

      <p className="et-as-reach">
        <Users size={15} />
        {reach?.error ? reach.error : reach ? `${reach.count} ${reach.count === 1 ? "person" : "people"} will get this.` : "Choose who to send it to."}
      </p>

      <div className="et-field">
        <label htmlFor="bc-subject">Subject</label>
        <input id="bc-subject" name="subject" maxLength={150} required placeholder="e.g. New courses this month" />
      </div>
      <div className="et-field">
        <label htmlFor="bc-body">Message</label>
        <textarea id="bc-body" name="body" rows={9} maxLength={8000} required placeholder={"Write your message. Leave a blank line between paragraphs.\n\nEach email starts with “Hi <first name>,” and ends “Regards, The Etivio team”."} />
      </div>
      <div className="et-form-grid">
        <div className="et-field">
          <label htmlFor="bc-cta">Button label (optional)</label>
          <input id="bc-cta" name="cta_label" maxLength={40} placeholder="e.g. See the courses" />
        </div>
        <div className="et-field">
          <label htmlFor="bc-url">Button link</label>
          <input id="bc-url" name="cta_url" maxLength={500} placeholder="etivio.co/learn/browse" />
        </div>
      </div>

      {(tested?.error || sent?.error) && <p className="et-flash et-flash-err">{sent?.error ?? tested?.error}</p>}
      {tested?.ok && !sent?.ok && <p className="et-flash et-flash-ok">{tested.ok}</p>}
      {sent?.ok && <p className="et-flash et-flash-ok">{sent.ok}</p>}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="submit" formAction={test} formNoValidate={false} className="et-btn et-btn-ghost">
          <TestTube2 size={15} /> Send me a test
        </button>
        <button
          type="button"
          className="et-btn et-btn-primary"
          disabled={busy || !reach?.count}
          onClick={async () => {
            const f = form.current;
            if (!f || !f.reportValidity()) return;
            const n = reach?.count ?? 0;
            if (!(await confirmDialog({ title: `Send to ${n} ${n === 1 ? "person" : "people"}?`, body: "This can't be undone. Send yourself a test first if you haven't.", confirmLabel: "Send now" }))) return;
            setBusy(true);
            f.requestSubmit();
            setTimeout(() => setBusy(false), 1500);
          }}
        >
          <Send size={15} /> {busy ? "Sending…" : reach?.count ? `Send to ${reach.count}` : "Send"}
        </button>
      </div>
    </form>
  );
}
