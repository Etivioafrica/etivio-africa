import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { PageHead } from "@/components/dash/ui";
import { requireAdmin } from "@/lib/admin";
import { formatBytes, formatDate } from "@/lib/format";
import { DocActions } from "../DocActions";
import { VisibilitySelect } from "../VisibilitySelect";

export const metadata = { title: "Document" };

type Kind = "pdf" | "image" | "video" | "audio" | "other";

function kindOf(mime: string | null, name: string | null): Kind {
  const m = (mime ?? "").toLowerCase();
  const ext = (name ?? "").toLowerCase().split(".").pop() ?? "";
  if (m === "application/pdf" || ext === "pdf") return "pdf";
  if (m.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "avif", "svg"].includes(ext)) return "image";
  if (m.startsWith("video/") || ["mp4", "webm", "mov", "m4v"].includes(ext)) return "video";
  if (m.startsWith("audio/") || ["mp3", "wav", "m4a", "ogg", "aac"].includes(ext)) return "audio";
  return "other";
}

export default async function AdminDocument({ params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireAdmin("documents");
  const { id } = await params;
  const { data: d } = await db
    .from("documents")
    .select(
      "id, title, description, file_url, file_name, file_size, mime_type, visibility, download_count, created_at, course:courses(id, title), lesson:lessons(id, title), uploader:profiles!documents_uploaded_by_fkey(id, full_name, username)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!d) notFound();
  const kind = kindOf(d.mime_type, d.file_name);

  return (
    <div className="et-page">
      <Link href="/admin/documents" className="et-back">
        <ArrowLeft size={14} /> Documents
      </Link>
      <PageHead title={d.title} sub={d.description ?? undefined} />

      <div className="et-grid-main" style={{ gridTemplateColumns: "minmax(0,1fr) 340px" }}>
        <section className="et-card et-doc-preview">
          {kind === "pdf" && <iframe src={d.file_url} title={d.title} />}
          {kind === "image" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={d.file_url} alt={d.title} />
          )}
          {kind === "video" && <video src={d.file_url} controls preload="metadata" />}
          {kind === "audio" && <audio src={d.file_url} controls preload="metadata" />}
          {kind === "other" && (
            <div className="et-doc-nopreview">
              <p>
                <b>{d.file_name ?? "This file"}</b> cannot be shown here. Download it to check what is inside.
              </p>
              <a href={d.file_url} target="_blank" rel="noreferrer" className="et-btn et-btn-sm">
                <Download size={14} /> Download
              </a>
            </div>
          )}
        </section>

        <section className="et-card">
          <div className="et-card-head">
            <h2>Details</h2>
            <DocActions id={d.id} url={d.file_url} title={d.title} hidden={d.visibility === "private"} back />
          </div>
          <dl className="et-doc-meta">
            <dt>Added by</dt>
            <dd>
              {d.uploader ? (
                <Link href={`/admin/users/${d.uploader.id}`}>
                  {d.uploader.full_name || d.uploader.username || "Unnamed"}
                  {d.uploader.username ? ` (@${d.uploader.username})` : ""}
                </Link>
              ) : (
                "Account deleted"
              )}
            </dd>
            <dt>Where</dt>
            <dd>
              {d.lesson && d.course ? (
                <Link href={`/admin/courses/${d.course.id}/lessons/${d.lesson.id}`}>Lesson: {d.lesson.title}</Link>
              ) : (
                "Document library"
              )}
            </dd>
            <dt>Course</dt>
            <dd>{d.course ? <Link href={`/admin/courses/${d.course.id}`}>{d.course.title}</Link> : "No course"}</dd>
            <dt>Visible to</dt>
            <dd>
              <VisibilitySelect id={d.id} value={d.visibility} />
            </dd>
            <dt>File</dt>
            <dd>
              {d.file_name ?? "File"}
              {d.file_size ? ` · ${formatBytes(d.file_size)}` : ""}
              {d.mime_type ? ` · ${d.mime_type}` : ""}
            </dd>
            <dt>Downloads</dt>
            <dd>{d.download_count}</dd>
            <dt>Added</dt>
            <dd>{formatDate(d.created_at)}</dd>
          </dl>
        </section>
      </div>
    </div>
  );
}
