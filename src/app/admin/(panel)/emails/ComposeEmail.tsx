"use client";

import { useEffect, useRef, useState } from "react";
import { Mail, Search, UserRound, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import type { FormState } from "@/app/(app)/teach/actions";
import { searchUsersForEmail, sendDirectEmail, type UserHit } from "./actions";

// "Write an email" button for Admin → Emails. It opens a modal: search a student, tutor or coach, write the subject and
// message, send. Opens by itself when the page was reached from a person's page (?to=…), with them already chosen.
export function ComposeEmailButton({ initial }: { initial: UserHit | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<UserHit | null>(initial);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<UserHit[]>([]);
  const [active, setActive] = useState(0);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (initial) dialog.current?.showModal();
  }, [initial]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    let live = true;
    const t = setTimeout(async () => {
      const r = await searchUsersForEmail(term).catch(() => []);
      if (live) {
        setHits(r);
        setActive(0);
      }
    }, 220);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const searching = !picked && q.trim().length >= 2;

  function pick(h: UserHit) {
    setPicked(h);
    setQ("");
    setHits([]);
  }

  function reset() {
    setPicked(null);
    setQ("");
    setHits([]);
    setFormKey((k) => k + 1);
  }

  // After a successful send, leave the confirmation on screen for a moment, then close and clear the form.
  async function send(prev: FormState, fd: FormData): Promise<FormState> {
    const res = await sendDirectEmail(prev, fd);
    if (res?.ok)
      setTimeout(() => {
        dialog.current?.close();
        reset();
      }, 1400);
    return res;
  }

  return (
    <>
      <button type="button" className="et-btn et-btn-primary" onClick={() => dialog.current?.showModal()}>
        <Mail size={15} /> Write an email
      </button>
      <dialog ref={dialog} className="et-modal" aria-label="Write an email" onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <ActionForm key={formKey} action={send} className="et-modal-form">
          <div className="et-modal-head">
            <div>
              <h2>Write an email</h2>
              <p>A private email to one student, tutor or coach. It goes out signed with your name.</p>
            </div>
            <button type="button" className="et-icon-btn" onClick={() => dialog.current?.close()} aria-label="Close">
              <X size={16} />
            </button>
          </div>
          <div className="et-modal-body">
            <input type="hidden" name="id" value={picked?.id ?? ""} />
            <div className="et-field">
              <label htmlFor="ce-to">To</label>
              {picked ? (
                <div className="et-input" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                    <b>{picked.name || "No name"}</b> <span className="et-muted">{picked.email}</span>
                  </span>
                  <button type="button" className="et-icon-btn" aria-label="Choose someone else" onClick={() => setPicked(null)}>
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div style={{ position: "relative" }}>
                  <Search size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--a-faint)" }} aria-hidden />
                  <input
                    id="ce-to"
                    autoComplete="off"
                    value={q}
                    placeholder="Search by name or email"
                    style={{ paddingLeft: 34 }}
                    onChange={(e) => setQ(e.target.value)}
                    onKeyDown={(e) => {
                      if (!hits.length) return;
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setActive((i) => Math.min(i + 1, hits.length - 1));
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setActive((i) => Math.max(i - 1, 0));
                      } else if (e.key === "Enter") {
                        e.preventDefault();
                        pick(hits[active]);
                      }
                    }}
                    role="combobox"
                    aria-expanded={searching}
                    aria-controls="ce-list"
                  />
                </div>
              )}
              {searching && (
                <ul id="ce-list" role="listbox" style={{ margin: "6px 0 0", padding: 6, listStyle: "none", maxHeight: 220, overflowY: "auto", border: "1px solid var(--a-border)", borderRadius: 12, background: "var(--a-panel-2)" }}>
                  {hits.length ? (
                    hits.map((h, i) => (
                      <li
                        key={h.id}
                        role="option"
                        aria-selected={i === active}
                        onClick={() => pick(h)}
                        onMouseEnter={() => setActive(i)}
                        style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 8, cursor: "pointer", background: i === active ? "var(--a-hover)" : "transparent" }}
                      >
                        <span style={{ display: "grid", placeItems: "center", width: 28, height: 28, flexShrink: 0, borderRadius: "50%", background: "var(--a-panel)" }}>
                          <UserRound size={14} />
                        </span>
                        <span style={{ minWidth: 0 }}>
                          <b style={{ display: "block", fontSize: 13.5 }}>{h.name || "No name"}</b>
                          <small className="et-muted" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {h.email}
                          </small>
                        </span>
                      </li>
                    ))
                  ) : (
                    <li style={{ padding: "8px 10px", fontSize: 13 }} className="et-muted">
                      No account found.
                    </li>
                  )}
                </ul>
              )}
            </div>
            <div className="et-field">
              <label htmlFor="ce-subject">Subject</label>
              <input id="ce-subject" name="subject" className="et-input" maxLength={150} required minLength={3} />
            </div>
            <div className="et-field">
              <label htmlFor="ce-body">Message</label>
              <textarea id="ce-body" name="body" className="et-input" rows={7} maxLength={5000} required minLength={10} placeholder="Write it the way you'd write to them." />
            </div>
          </div>
          <div className="et-modal-foot">
            <button type="button" className="et-btn et-btn-ghost" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <SubmitButton className="et-btn et-btn-primary" pendingLabel="Sending…">
              Send email
            </SubmitButton>
          </div>
        </ActionForm>
      </dialog>
    </>
  );
}
