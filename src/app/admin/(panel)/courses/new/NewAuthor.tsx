"use client";
import { useState, useTransition } from "react";
import { UserPlus } from "lucide-react";
import { addAuthor } from "../author-actions";

// "+ New author" under the Author picker: name and email make (or upgrade) an account with the tutor role.
export function NewAuthor({ onAdded }: { onAdded: (author: { id: string; label: string }, created: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  if (!open)
    return (
      <button type="button" className="et-btn et-btn-ghost et-btn-sm et-author-new-open" onClick={() => setOpen(true)}>
        <UserPlus size={14} /> New author
      </button>
    );

  const submit = () =>
    start(async () => {
      setError("");
      const res = await addAuthor(name, email);
      if (res.error || !res.author) return setError(res.error ?? "Could not add the author.");
      onAdded(res.author, !!res.created);
      setOpen(false);
      setName("");
      setEmail("");
    });

  return (
    <div className="et-author-new">
      <b>New author</b>
      <small>If they already have an Etivio account they become an author. If not, we create one and email them how to sign in.</small>
      <input aria-label="Author's full name" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
      <input
        aria-label="Author's email"
        type="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
      />
      {error && <small className="et-author-new-err">{error}</small>}
      <div className="et-author-new-actions">
        <button type="button" className="et-btn et-btn-primary et-btn-sm" disabled={busy} onClick={submit}>
          {busy ? "Adding…" : "Add author"}
        </button>
        <button type="button" className="et-btn et-btn-ghost et-btn-sm" disabled={busy} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
}
