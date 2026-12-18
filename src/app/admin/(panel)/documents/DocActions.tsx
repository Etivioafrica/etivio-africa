"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Download, Eye, EyeOff, FileSearch, Trash2 } from "lucide-react";
import { confirmDialog } from "@/components/dash/dialogs";
import { deleteDocument, setDocumentHidden } from "./actions";

// Row actions: open the file to review it, hide it from everyone but admins (or bring it back), remove it for good.
export function DocActions({ id, url, title, hidden, back }: { id: string; url: string; title: string; hidden: boolean; back?: boolean }) {
  const router = useRouter();
  const fd = (extra: Record<string, string> = {}) => {
    const f = new FormData();
    f.set("id", id);
    for (const [k, v] of Object.entries(extra)) f.set(k, v);
    return f;
  };
  return (
    <div className="et-row-actions">
      {!back && (
        <Link href={`/admin/documents/${id}`} aria-label="Preview" data-tip="Preview">
          <FileSearch size={14} />
        </Link>
      )}
      <a href={url} target="_blank" rel="noreferrer" aria-label="Download file" data-tip="Download">
        <Download size={14} />
      </a>
      <button
        type="button"
        aria-label={hidden ? "Show again" : "Hide from students"}
        data-tip={hidden ? "Show again" : "Hide from students"}
        onClick={async () => {
          if (!hidden && !(await confirmDialog({ title: `Hide "${title}"?`, body: "Students stop seeing it right away. Only admins can open it until you show it again.", confirmLabel: "Hide" }))) return;
          await setDocumentHidden(fd({ hidden: hidden ? "0" : "1" }));
        }}
      >
        {hidden ? <Eye size={14} /> : <EyeOff size={14} />}
      </button>
      <button
        type="button"
        className="is-danger"
        aria-label="Remove document"
        data-tip="Remove"
        onClick={async () => {
          if (!(await confirmDialog({ title: `Remove "${title}"?`, body: "The file is deleted for everyone and cannot be brought back.", confirmLabel: "Remove", danger: true }))) return;
          await deleteDocument(fd());
          if (back) router.push("/admin/documents");
        }}
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}
