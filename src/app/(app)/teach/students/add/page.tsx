import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Empty } from "@/components/dash/ui";
import { AddStudentsForm, ResendInvites } from "@/components/dash/AddStudentsForm";
import { getCurrentUser } from "@/lib/auth";
import { canTeach } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { listInvites } from "@/lib/data/course-invites";
import { formatDate } from "@/lib/format";
import { addStudentsToMyCourse, resendMyInvites } from "./actions";

export const metadata = { title: "Add students" };

type Props = { searchParams: Promise<{ course?: string }> };

// Bring in students a tutor already has, e.g. people taught offline: they get the course free, without paying again.
export default async function AddStudents({ searchParams }: Props) {
  const [user, { course }] = await Promise.all([getCurrentUser(), searchParams]);
  if (!canTeach(user.roles)) redirect("/teach");
  const { data: courses } = await createAdminClient().from("courses").select("id, title, status").eq("instructor_id", user.id).neq("status", "archived").order("title");
  const mine = courses ?? [];
  const invites = await listInvites(mine.map((c) => c.id));
  const title = new Map(mine.map((c) => [c.id, c.title]));
  const waiting = new Map<string, number>();
  for (const i of invites) if (!i.claimed_at) waiting.set(i.course_id, (waiting.get(i.course_id) ?? 0) + 1);

  return (
    <div className="et-page">
      <Link href="/teach/students" className="et-back">
        <ArrowLeft size={15} /> Students
      </Link>
      <div className="et-page-head">
        <div>
          <h1>Add students</h1>
          <p>Give your existing students, like people you taught offline, free access to your course using their email addresses.</p>
        </div>
      </div>

      {mine.length ? (
        <div className="et-as-layout">
          <AddStudentsForm courses={mine} initialCourse={course && title.has(course) ? course : undefined} action={addStudentsToMyCourse} />
          <section className="et-card et-card-pad">
            <h2 style={{ marginTop: 0 }}>How it works</h2>
            <ol className="et-as-steps">
              <li>
                <span>1</span>
                <div>
                  <b>Paste their emails</b>
                  One per line, with their name if you have it, or load a CSV from a spreadsheet.
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <b>Students already on Etivio are enrolled at once</b>
                  They get an email saying the course is ready in their dashboard.
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <b>Everyone else gets an invite</b>
                  The email has a link to create a free account. When they sign up with that same email, the course is already there. Nobody pays.
                </div>
              </li>
              <li>
                <span>4</span>
                <div>
                  <b>Follow up below</b>
                  See who has joined, and remind the people who haven&apos;t.
                </div>
              </li>
            </ol>
          </section>
        </div>
      ) : (
        <section className="et-card">
          <Empty title="Create a course first" action={{ href: "/teach/courses/new", label: "New course" }}>
            Once you have a course, you can add your students to it here.
          </Empty>
        </section>
      )}

      {invites.length > 0 && (
        <section className="et-card" style={{ marginTop: 20 }}>
          <div className="et-card-head">
            <h2>Invited students</h2>
            <span className="et-muted">
              {invites.filter((i) => i.claimed_at).length} of {invites.length} joined
            </span>
          </div>
          {[...waiting.entries()].length > 0 && (
            <div className="et-card-pad" style={{ display: "flex", flexWrap: "wrap", gap: 12, paddingTop: 0 }}>
              {[...waiting.entries()].map(([id, n]) => (
                <div key={id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="et-muted" style={{ fontSize: 13 }}>
                    {title.get(id)}:
                  </span>
                  <ResendInvites courseId={id} waiting={n} resend={resendMyInvites} />
                </div>
              ))}
            </div>
          )}
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course</th>
                  <th className="et-hide-sm">Added</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {invites.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <b style={{ display: "block" }}>{i.name || i.email}</b>
                      {i.name && <small className="et-muted">{i.email}</small>}
                    </td>
                    <td>{title.get(i.course_id)}</td>
                    <td className="et-hide-sm" style={{ whiteSpace: "nowrap" }}>
                      {formatDate(i.created_at)}
                    </td>
                    <td>
                      {i.claimed_at ? (
                        <span className="et-status et-status-green">Enrolled</span>
                      ) : (
                        <span className="et-status et-status-amber" title={i.emailed_at ? `Emailed ${i.emails_sent} ${i.emails_sent === 1 ? "time" : "times"}, last on ${formatDate(i.emailed_at)}` : "Not emailed"}>
                          {i.emailed_at ? "Invited, not joined" : "Waiting, not emailed"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
