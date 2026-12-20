"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, ExternalLink, Eye, EyeOff, FileText, KeyRound, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { uploadFile } from "@/lib/upload-client";
import { fileSize } from "@/lib/data/project-chat-shared";
import { VAULT_KINDS, type VaultItem, type VaultKind, type VaultLog } from "@/lib/data/project-extras-shared";
import { deleteVaultItem, revealSecret, saveVaultItem, vaultDownload } from "../../extras-actions";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const VERB: Record<string, string> = { create: "added", update: "changed", delete: "deleted", reveal: "viewed", copy: "copied", download: "downloaded" };

type Props = { teamId: string; items: VaultItem[]; log: VaultLog[]; viewerId: string; canManage: boolean; ready: boolean };

export function VaultTab({ teamId, items, log, viewerId, canManage, ready }: Props) {
  const [form, setForm] = useState<VaultItem | "new" | null>(null);
  const [shown, setShown] = useState<{ id: string; secret: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  async function reveal(i: VaultItem) {
    if (shown?.id === i.id) return setShown(null);
    const r = await revealSecret(i.id, "reveal");
    if (r.error) return setError(r.error);
    setShown({ id: i.id, secret: r.secret ?? "" });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(null), 12000);
  }

  async function copy(i: VaultItem, what: "secret" | "user") {
    let text = i.username;
    if (what === "secret") {
      const r = await revealSecret(i.id, "copy");
      if (r.error) return setError(r.error);
      text = r.secret ?? "";
    }
    await navigator.clipboard.writeText(text);
    setCopied(`${i.id}:${what}`);
    setTimeout(() => setCopied(null), 1500);
  }

  async function download(i: VaultItem) {
    const r = await vaultDownload(i.id);
    if (r.error || !r.url) return setError(r.error ?? "Couldn't open the file.");
    window.location.href = r.url;
  }

  return (
    <div className="et-px-vault">
      <div className="et-px-vault-head">
        <p className="et-px-shield">
          <ShieldCheck size={16} />
          Logins, API keys, environment settings and files are encrypted before they are saved and stay hidden until someone reveals or copies them. Only members of this project can open the vault (not guests), and every view is
          logged. Don&apos;t put secrets in chat or notes.
        </p>
        {ready && (
          <button type="button" className="et-btn et-btn-primary" onClick={() => (setForm("new"), setError(null))}>
            <Plus size={15} /> Add to vault
          </button>
        )}
      </div>
      {!ready && <p className="et-px-err">The vault isn&apos;t switched on for this site yet: the encryption key (VAULT_KEY) is missing.</p>}
      {error && <p className="et-px-err">{error}</p>}
      {form && <VaultForm teamId={teamId} item={form === "new" ? null : form} onDone={() => setForm(null)} />}

      {items.length === 0 && !form ? (
        <div className="et-card et-px-empty">
          <KeyRound size={24} />
          <b>Nothing in the vault yet</b>
          <span>Keep the team&apos;s logins, API keys and private files here instead of in chat.</span>
        </div>
      ) : (
        <div className="et-px-vault-grid">
          {items.map((i) => {
            const canEdit = canManage || i.createdBy === viewerId;
            const meta = VAULT_KINDS.find((k) => k.value === i.kind)!;
            return (
              <article key={i.id} className="et-card et-px-item">
                <header>
                  <span className="et-px-kind">{meta.label}</span>
                  <b>{i.label}</b>
                  {i.url && (
                    <a href={/^https?:\/\//i.test(i.url) ? i.url : `https://${i.url}`} target="_blank" rel="noopener noreferrer nofollow">
                      <ExternalLink size={13} />
                      {i.url.replace(/^https?:\/\//i, "").replace(/\/$/, "")}
                    </a>
                  )}
                </header>
                {i.username && (
                  <div className="et-px-field">
                    <small>{i.kind === "api" ? "Name" : "Username"}</small>
                    <span>{i.username}</span>
                    <button type="button" aria-label="Copy username" onClick={() => copy(i, "user")}>
                      {copied === `${i.id}:user` ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                )}
                {i.hasSecret && (
                  <div className="et-px-field">
                    <small>{meta.secret.split(" (")[0]}</small>
                    <span className={shown?.id === i.id ? "et-px-secret is-shown" : "et-px-secret"}>{shown?.id === i.id ? shown.secret : "••••••••••••"}</span>
                    <button type="button" aria-label={shown?.id === i.id ? "Hide" : "Reveal"} onClick={() => reveal(i)}>
                      {shown?.id === i.id ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                    <button type="button" aria-label="Copy" onClick={() => copy(i, "secret")}>
                      {copied === `${i.id}:secret` ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                )}
                {i.fileName && (
                  <div className="et-px-field">
                    <FileText size={16} />
                    <span>
                      {i.fileName}
                      {i.fileSize ? <small> · {fileSize(i.fileSize)}</small> : null}
                    </span>
                    <button type="button" aria-label="Download" onClick={() => download(i)}>
                      <Download size={14} />
                    </button>
                  </div>
                )}
                {i.note && <p className="et-px-item-note">{i.note}</p>}
                <footer>
                  <small className="et-px-faint">
                    Added by {i.createdByName} · {when(i.updatedAt)}
                  </small>
                  {canEdit && (
                    <span className="et-px-row">
                      {i.kind !== "file" && (
                        <button type="button" className="et-px-icon" aria-label="Edit" title="Edit" onClick={() => (setForm(i), setError(null))}>
                          <Pencil size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="et-px-icon"
                        aria-label="Delete"
                        title="Delete"
                        onClick={async () => {
                          if (!confirm(`Delete "${i.label}" from the vault?`)) return;
                          const r = await deleteVaultItem(i.id);
                          if (r.error) setError(r.error);
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      )}

      {canManage && log.length > 0 && (
        <details className="et-card et-px-sec et-px-edit">
          <summary>Activity ({log.length})</summary>
          <ul className="et-px-log">
            {log.map((l) => (
              <li key={l.id}>
                <b>{l.userName}</b> {VERB[l.action] ?? l.action} <b>{l.itemLabel}</b>
                <small>{when(l.at)}</small>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function VaultForm({ teamId, item, onDone }: { teamId: string; item: VaultItem | null; onDone: () => void }) {
  const [kind, setKind] = useState<VaultKind>(item?.kind ?? "login");
  const [label, setLabel] = useState(item?.label ?? "");
  const [url, setUrl] = useState(item?.url ?? "");
  const [username, setUsername] = useState(item?.username ?? "");
  const [secret, setSecret] = useState("");
  const [note, setNote] = useState(item?.note ?? "");
  const [show, setShow] = useState(false);
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const meta = VAULT_KINDS.find((k) => k.value === kind)!;

  async function pick(f: File | undefined) {
    if (!f) return;
    setError(null);
    setProgress(0);
    try {
      const u = await uploadFile("vault", f, f.name, { onProgress: setProgress });
      setFile({ url: u.url, name: u.name });
      if (!label) setLabel(f.name.replace(/\.[^.]+$/, ""));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    }
    setProgress(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await saveVaultItem({ teamId, id: item?.id, kind, label, url, username, secret, note, file });
    setBusy(false);
    if (r.error) return setError(r.error);
    onDone();
  }

  return (
    <form className="et-card et-px-sec et-px-form" onSubmit={submit}>
      <h2>{item ? `Edit ${item.label}` : "Add to the vault"}</h2>
      {!item && (
        <div className="et-px-kinds" role="radiogroup" aria-label="What are you adding?">
          {VAULT_KINDS.map((k) => (
            <button key={k.value} type="button" role="radio" aria-checked={kind === k.value} className={kind === k.value ? "is-on" : undefined} onClick={() => setKind(k.value)}>
              {k.label}
            </button>
          ))}
        </div>
      )}
      <label>
        <b>Name</b>
        <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} required placeholder={kind === "file" ? "e.g. Signed contract" : "e.g. Stripe dashboard"} />
      </label>
      {kind === "login" && (
        <label>
          <b>Website (optional)</b>
          <input value={url} onChange={(e) => setUrl(e.target.value)} maxLength={500} placeholder="https://" />
        </label>
      )}
      {(kind === "login" || kind === "api") && (
        <label>
          <b>{kind === "api" ? "Key name (optional)" : "Username or email"}</b>
          <input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={300} autoComplete="off" />
        </label>
      )}
      {kind !== "file" && (
        <label>
          <b>
            {meta.secret}
            {item ? " (leave empty to keep the current one)" : ""}
          </b>
          {kind === "env" ? (
            <textarea value={secret} onChange={(e) => setSecret(e.target.value)} rows={6} maxLength={20000} placeholder={"DATABASE_URL=...\nAPI_KEY=..."} spellCheck={false} className="et-px-mono" />
          ) : (
            <span className="et-px-pass">
              <input type={show ? "text" : "password"} value={secret} onChange={(e) => setSecret(e.target.value)} maxLength={20000} autoComplete="new-password" spellCheck={false} />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide" : "Show"}>
                {show ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </span>
          )}
        </label>
      )}
      {kind === "file" && !item && (
        <label>
          <b>File (up to 100 MB)</b>
          <input type="file" onChange={(e) => pick(e.target.files?.[0])} />
          {progress !== null && <small>Uploading {progress}%</small>}
          {file && <small>Ready: {file.name}</small>}
        </label>
      )}
      <label>
        <b>Note (optional)</b>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="e.g. Use the team card, ask Ada before changing" />
      </label>
      {error && <p className="et-px-err">{error}</p>}
      <div className="et-px-row">
        <button type="button" className="et-btn et-btn-ghost" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="et-btn et-btn-primary" disabled={busy || progress !== null}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
