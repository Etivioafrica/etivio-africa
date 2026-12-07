"use client";

import { useEffect, useRef, useState } from "react";
import { Search, UserRound, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { searchUsersForEmail, sendDirectEmail, type UserHit } from "./actions";

// Write a private email to one person: search for them by name or email, then write the subject and message.
export function ComposeEmail({ initial }: { initial: UserHit | null }) {
  const [picked, setPicked] = useState<UserHit | null>(initial);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<UserHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    let live = true;
    const t = setTimeout(async () => {
      const r = await searchUsersForEmail(term).catch(() => []);
      if (live) {
        setHits(r);
        setActive(0);
        setOpen(true);
      }
    }, 220);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function pick(h: UserHit) {
    setPicked(h);
    setQ("");
    setHits([]);
    setOpen(false);
  }

  return (
    <ActionForm action={sendDirectEmail} toast className="et-card-pad">
      <input type="hidden" name="id" value={picked?.id ?? ""} />
      <div className="et-field" ref={wrap} style={{ position: "relative" }}>
        <label htmlFor="ce-to">To</label>
        {picked ? (
          <div className="et-input" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={{ minWidth: 0 }}>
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
              placeholder="Search a student, tutor or coach by name or email"
              style={{ paddingLeft: 34 }}
              onChange={(e) => setQ(e.target.value)}
              onFocus={() => hits.length && setOpen(true)}
              onKeyDown={(e) => {
                if (!open || !hits.length) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((i) => Math.min(i + 1, hits.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  pick(hits[active]);
                } else if (e.key === "Escape") setOpen(false);
              }}
              role="combobox"
              aria-expanded={open}
              aria-controls="ce-list"
            />
          </div>
        )}
        {!picked && open && q.trim().length >= 2 && (
          <ul
            id="ce-list"
            role="listbox"
            style={{ position: "absolute", zIndex: 20, left: 0, right: 0, top: "100%", marginTop: 4, padding: 6, listStyle: "none", maxHeight: 280, overflowY: "auto", border: "1px solid var(--a-border)", borderRadius: 12, background: "var(--a-panel)", boxShadow: "0 12px 32px rgba(0,0,0,.18)" }}
          >
            {hits.length ? (
              hits.map((h, i) => (
                <li
                  key={h.id}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(h);
                  }}
                  onMouseEnter={() => setActive(i)}
                  style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 8, cursor: "pointer", background: i === active ? "var(--a-hover)" : "transparent" }}
                >
                  <span style={{ display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: "50%", background: "var(--a-panel-2)" }}>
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
        <textarea id="ce-body" name="body" className="et-input" rows={7} maxLength={5000} required minLength={10} placeholder="Write it the way you'd write to them. It goes out signed with your name." />
      </div>
      <div className="et-form-foot">
        <SubmitButton className="et-btn et-btn-primary" pendingLabel="Sending…">
          Send email
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
