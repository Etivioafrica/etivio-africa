"use client";
import { useTransition } from "react";
import { Copy, Download, Trash2 } from "lucide-react";
import { useToast } from "@/components/dash/useToast";
import { confirmDialog } from "@/components/dash/dialogs";
import { formatDate } from "@/lib/format";
import { deleteMedia } from "./actions";

type Item = { key: string; url: string; size: number; at: string | null; usedBy: string[] };

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function MediaGrid({ items, deletable }: { items: Item[]; deletable: boolean }) {
  const [toast, show] = useToast();
  const [pending, start] = useTransition();

  const copy = async (url: string) => {
    await navigator.clipboard.writeText(url).catch(() => {});
    show({ ok: "Link copied." });
  };
  const remove = async (key: string) => {
    if (!(await confirmDialog({ title: "Delete this image for good?", body: "It's removed from storage and can't be brought back.", confirmLabel: "Delete" }))) return;
    start(async () => show(await deleteMedia(key)));
  };

  return (
    <div className="et-media-grid">
      {toast}
      {items.map((m) => (
        <figure key={m.key} className="et-media-item">
          <a href={m.url} target="_blank" rel="noopener noreferrer" className="et-media-thumb">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.url} alt="" loading="lazy" />
          </a>
          <figcaption>
            <small className={m.usedBy.length ? "et-media-used" : "et-media-free"} title={m.usedBy.join("\n")}>
              {m.usedBy.length ? m.usedBy[0] + (m.usedBy.length > 1 ? ` +${m.usedBy.length - 1}` : "") : "Not in use"}
            </small>
            <small className="et-muted">
              {m.at ? formatDate(m.at) : ""} · {kb(m.size)}
            </small>
            <span className="et-row-actions">
              <button type="button" onClick={() => copy(m.url)} data-tip="Copy link" aria-label="Copy link">
                <Copy size={14} />
              </button>
              <a href={m.url} download data-tip="Download" aria-label="Download">
                <Download size={14} />
              </a>
              {deletable && !m.usedBy.length && (
                <button type="button" disabled={pending} onClick={() => remove(m.key)} data-tip="Delete for good" aria-label="Delete for good">
                  <Trash2 size={14} />
                </button>
              )}
            </span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
