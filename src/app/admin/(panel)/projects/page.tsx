import Link from "next/link";
import { PageHead, Status } from "@/components/dash/ui";
import { requireAdmin } from "@/lib/admin";
import { profileNames } from "@/lib/data/admin";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Projects" };

// Every project brief on Etivio. Management tools (moderation, open projects) come later; see docs/WHITEPAPER-PLAN.md step 5.
export default async function AdminProjects() {
  const { db } = await requireAdmin("coaching");
  const [{ data: projects }, { data: subs }] = await Promise.all([
    db.from("projects").select("id, title, status, level, author_id, created_at").order("created_at", { ascending: false }).limit(200),
    db.from("project_submissions").select("project_id"),
  ]);
  const names = await profileNames(db, (projects ?? []).map((p) => p.author_id));
  const subCount = new Map<string, number>();
  for (const s of subs ?? []) subCount.set(s.project_id, (subCount.get(s.project_id) ?? 0) + 1);

  return (
    <div className="et-page">
      <PageHead title="Projects" sub="Project briefs set by coaches, and how many learners have submitted work." />
      <section className="et-card">
        {projects?.length ? (
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Set by</th>
                  <th>Level</th>
                  <th className="et-th-right">Submissions</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/projects/${p.id}`}>
                        <b>{p.title}</b>
                      </Link>
                    </td>
                    <td>{names.get(p.author_id) || "Unnamed"}</td>
                    <td style={{ textTransform: "capitalize" }}>{p.level}</td>
                    <td className="et-td-right">{subCount.get(p.id) ?? 0}</td>
                    <td>
                      <Status value={p.status} />
                    </td>
                    <td>{formatDate(p.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="et-empty">No projects yet.</p>
        )}
      </section>
    </div>
  );
}
