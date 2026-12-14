import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AddStudentsForm, ResendInvites } from "@/components/dash/AddStudentsForm";
import { requireAdmin } from "@/lib/admin";
import { listInvites } from "@/lib/data/course-invites";
import { formatDate } from "@/lib/format";
import { adminAddStudents, adminResendInvites } from "./actions";

export const metadata = { title: "Add students" };

type Props = { searchParams: Promise<{ course?: string }> };

export default function AdminAddStudents({ searchParams }: Props) {
  return (
    <div className="et-page">
      <Link href="/admin/courses/students" className="et-back">
        <ArrowLeft size={15} /> Students
      </Link>
      <div className="et-page-head">
        <div>
          <h1>Add students</h1>
          <p>Give people free access to a course by email, for example a tutor&apos;s offline class. Those without an account are invited to sign up.</p>
        </div>
      </div>
      <Suspense fallback={<div className="et-skel" style={{ height: 520 }} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Props) {
  const { db } = await requireAdmin("courses");
  const { course } = await searchParams;
  const { data: courses } = await db.from("courses").select("id, title").neq("status", "archived").order("title");
  const all = courses ?? [];
  const title = new Map(all.map((c) => [c.id, c.title]));
  const chosen = course && title.has(course) ? course : undefined;
  // The list below follows the chosen course; without one it shows the latest invites across all courses.
  const invites = await listInvites(chosen ? [chosen] : all.map((c) => c.id));
  const waiting = invites.filter((i) => !i.claimed_at).length;

  return (
    <>
      <AddStudentsForm courses={all} initialCourse={chosen} action={adminAddStudents} />
      {invites.length > 0 && (
        <section className="et-card" style={{ marginTop: 20 }}>
          <div className="et-card-head">
            <h2>{chosen ? `Invited to ${title.get(chosen)}` : "Recent invites"}</h2>
            {chosen ? (
              <ResendInvites courseId={chosen} waiting={waiting} resend={adminResendInvites} />
            ) : (
              <span className="et-muted">
                {invites.filter((i) => i.claimed_at).length} of {invites.length} joined
              </span>
            )}
          </div>
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Added</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {invites.slice(0, 300).map((i) => (
                  <tr key={i.id}>
                    <td>
                      <b style={{ display: "block" }}>{i.name || i.email}</b>
                      {i.name && <small className="et-muted">{i.email}</small>}
                    </td>
                    <td>
                      <Link href={`/admin/courses/students/add?course=${i.course_id}`}>{title.get(i.course_id)}</Link>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDate(i.created_at)}</td>
                    <td>
                      {i.claimed_at ? (
                        <span className="et-status et-status-green">Enrolled</span>
                      ) : (
                        <span className="et-status et-status-amber">{i.emailed_at ? `Invited${i.emails_sent > 1 ? ` ×${i.emails_sent}` : ""}, not joined` : "Waiting, not emailed"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
