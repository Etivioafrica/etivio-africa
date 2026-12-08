import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { TrashList } from "./TrashList";

export const metadata = { title: "Course trash" };

export default function CourseTrash() {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const { db } = await requireAdmin("courses");
  const { data } = await db
    .from("courses")
    .select("id, title, cover_url, trashed_status, deleted_at, instructor:profiles!courses_instructor_id_fkey(full_name), by:profiles!courses_deleted_by_fkey(full_name)")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });
  const rows = (data ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    coverUrl: c.cover_url,
    was: c.trashed_status,
    at: c.deleted_at!,
    instructor: c.instructor?.full_name ?? null,
    by: c.by?.full_name ?? null,
  }));
  return (
    <>
      <div className="et-page-head">
        <div>
          <h1>Trash</h1>
          <p>Deleted courses wait here until you restore them or delete them for good. Their images are never deleted and stay in Media.</p>
        </div>
        <Link href="/admin/courses" className="et-btn et-btn-ghost">
          <ArrowLeft size={15} /> All courses
        </Link>
      </div>
      <TrashList rows={rows} />
    </>
  );
}
