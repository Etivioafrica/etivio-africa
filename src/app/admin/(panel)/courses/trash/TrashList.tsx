"use client";
import { useState, useTransition } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { Cover } from "@/components/dash/ui";
import { useToast } from "@/components/dash/useToast";
import { confirmDialog } from "@/components/dash/dialogs";
import { formatDate } from "@/lib/format";
import { COURSE_STATUS_LABEL } from "@/lib/course-status";
import { deleteCoursesForever, restoreCourse } from "../actions";

type Row = { id: string; title: string; coverUrl: string | null; was: keyof typeof COURSE_STATUS_LABEL | null; at: string; instructor: string | null; by: string | null };

export function TrashList({ rows }: { rows: Row[] }) {
  const [toast, show] = useToast();
  const [pending, start] = useTransition();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const all = rows.length > 0 && rows.every((r) => picked.has(r.id));
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const forever = async (ids: string[]) => {
    const ok = await confirmDialog({
      title: `Delete ${ids.length === 1 ? "this course" : `${ids.length} courses`} for good?`,
      body: "Lessons, modules and quizzes are removed and can't be brought back. Images and files stay in Media.",
      confirmLabel: "Delete for good",
    });
    if (!ok) return;
    start(async () => {
      const res = await deleteCoursesForever(ids);
      show(res);
      if (res.ok) setPicked(new Set());
    });
  };

  return (
    <section className="et-card">
      {toast}
      {picked.size > 0 && (
        <div className="et-bulk-bar">
          <b>{picked.size} selected</b>
          <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={() => setPicked(new Set())} disabled={pending}>
            Clear
          </button>
          <button type="button" className="et-btn et-btn-sm et-btn-danger" onClick={() => forever([...picked])} disabled={pending}>
            <Trash2 size={14} /> Delete for good
          </button>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="et-empty">The trash is empty.</p>
      ) : (
        <div className="et-table-wrap">
          <table className="et-table et-blog-table">
            <thead>
              <tr>
                <th className="et-th-check">
                  <input type="checkbox" checked={all} onChange={() => setPicked(all ? new Set() : new Set(rows.map((r) => r.id)))} aria-label="Select all" />
                </th>
                <th>Course</th>
                <th>Was</th>
                <th>Deleted</th>
                <th className="et-td-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={picked.has(r.id) ? "is-picked" : undefined}>
                  <td className="et-td-check">
                    <input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${r.title}`} />
                  </td>
                  <td>
                    <span className="et-cell-main">
                      <Cover url={r.coverUrl} small />
                      <span>
                        <b>{r.title}</b>
                        <small>{r.instructor ?? "No instructor"}</small>
                      </span>
                    </span>
                  </td>
                  <td>{r.was ? COURSE_STATUS_LABEL[r.was] : "Draft"}</td>
                  <td>
                    {formatDate(r.at)}
                    {r.by && <small className="et-muted"> by {r.by}</small>}
                  </td>
                  <td className="et-td-right">
                    <span className="et-row-actions">
                      <button type="button" disabled={pending} onClick={() => start(async () => show(await restoreCourse(r.id)))} data-tip="Restore" aria-label="Restore">
                        <RotateCcw size={14} />
                      </button>
                      <button type="button" disabled={pending} onClick={() => forever([r.id])} data-tip="Delete for good" aria-label="Delete for good">
                        <Trash2 size={14} />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
