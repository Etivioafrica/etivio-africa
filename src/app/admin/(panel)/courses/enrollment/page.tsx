import { Suspense } from "react";
import Link from "next/link";
import { requireSuperAdmin } from "@/lib/admin";
import { formatDateTime, formatMoney } from "@/lib/format";
import { EnrollmentForm } from "./EnrollmentForm";
import { checkEnrolment, enrolStudent, findStudents, findStudentsByEmail } from "./actions";

export const metadata = { title: "Enrollment" };

const KINDS: Record<string, { label: string; tone: string }> = {
  "enrolment.offline": { label: "Offline, no payment", tone: "grey" },
  "enrolment.paid_recovered": {
    label: "Paid, confirmed by Paystack",
    tone: "green",
  },
  "enrolment.paid_manual": { label: "Paid, recorded by hand", tone: "blue" },
};

export default function EnrollmentPage() {
  return (
    <div className="et-page">
      <div className="et-page-head">
        <div>
          <h1>Enrollment</h1>
          <p>Give students a course by hand: people you taught offline, or people who paid but never got access.</p>
        </div>
      </div>
      <Suspense fallback={<div className="et-skel" style={{ height: 520 }} />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const { db } = await requireSuperAdmin();
  const [{ data: courses }, { data: log }] = await Promise.all([
    db.from("courses").select("id, title, price_minor, currency, status").neq("status", "archived").order("title"),
    db
      .from("admin_audit_log")
      .select("id, action, target_id, meta, created_at, actor:profiles!admin_audit_log_actor_id_fkey(full_name)")
      .in("action", Object.keys(KINDS))
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const all = courses ?? [];
  const recent = log ?? [];
  const title = new Map(all.map((c) => [c.id, c.title]));
  const userIds = [...new Set(recent.map((r) => (r.meta as { user_id?: string })?.user_id).filter((id): id is string => !!id))];
  const { data: people } = userIds.length ? await db.from("profiles").select("id, full_name").in("id", userIds) : { data: [] };
  const name = new Map((people ?? []).map((p) => [p.id, p.full_name]));

  return (
    <>
      <EnrollmentForm
        actions={{ find: findStudents, findByEmail: findStudentsByEmail, check: checkEnrolment, enrol: enrolStudent }}
        courses={all.map((c) => ({
          id: c.id,
          title: c.title,
          price: c.price_minor ? formatMoney(c.price_minor, c.currency) : "Free",
          draft: c.status !== "published",
        }))}
      />
      {recent.length > 0 && (
        <section className="et-card" style={{ marginTop: 20 }}>
          <div className="et-card-head">
            <h2>Recent manual enrollments</h2>
          </div>
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course</th>
                  <th>How</th>
                  <th>By</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r) => {
                  const meta = (r.meta ?? {}) as {
                    user_id?: string;
                    amount?: number;
                    reference?: string;
                    order?: string;
                  };
                  const kind = KINDS[r.action];
                  return (
                    <tr key={r.id}>
                      <td>{meta.user_id ? <Link href={`/admin/users/${meta.user_id}`}>{name.get(meta.user_id) || "Student"}</Link> : "Student"}</td>
                      <td>{r.target_id ? (title.get(r.target_id) ?? "Deleted course") : ""}</td>
                      <td>
                        <span className={`et-status et-status-${kind.tone}`}>{kind.label}</span>
                        {meta.amount ? (
                          <small className="et-muted" style={{ display: "block", marginTop: 4 }}>
                            {formatMoney(meta.amount)} · {meta.reference || meta.order}
                          </small>
                        ) : null}
                      </td>
                      <td>{r.actor?.full_name || "Admin"}</td>
                      <td style={{ whiteSpace: "nowrap" }}>{formatDateTime(r.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
