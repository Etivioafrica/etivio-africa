import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { PLAN_LIMITS, PROJECT_TYPES, isPlan } from "@/lib/data/campus-teams-shared";
import { decideStudent, setUserPlan } from "./actions";

export const metadata = { title: "Team projects" };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function WorkspacesPage() {
  return (
    <div className="et-page">
      <div className="et-page-head">
        <div>
          <h1>Team projects</h1>
          <p>Projects people run with their teams, their plans, and student requests waiting for a check.</p>
        </div>
      </div>
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Body />
      </Suspense>
    </div>
  );
}

async function Body() {
  const { db } = await requireAdmin("users");
  await connection();
  const [{ data: teams }, { data: plans }, { data: requests }] = await Promise.all([
    db.from("campus_teams").select("id, title, owner_id, project_type, visibility, status, created_at").order("created_at", { ascending: false }).limit(300),
    db.from("project_plans").select("user_id, plan").neq("plan", "free"),
    db.from("project_plans").select("user_id, school, note, updated_at").eq("student_status", "pending").is("school_token", null).order("updated_at"),
  ]);
  const ids = (teams ?? []).map((t) => t.id);
  const { data: members } = ids.length ? await db.from("campus_team_members").select("team_id").in("team_id", ids).eq("status", "active") : { data: [] };
  const count = new Map<string, number>();
  for (const m of members ?? []) count.set(m.team_id, (count.get(m.team_id) ?? 0) + 1);
  const planOf = new Map((plans ?? []).map((p) => [p.user_id, p.plan]));
  const peopleIds = [...new Set([...(teams ?? []).map((t) => t.owner_id), ...(requests ?? []).map((r) => r.user_id)])];
  const { data: people } = peopleIds.length ? await db.from("profiles").select("id, full_name, username").in("id", peopleIds) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  const name = (id: string) => who.get(id)?.full_name || "Member";

  return (
    <>
      <div className="et-grid-2" style={{ marginBottom: 16 }}>
        <section className="et-card" style={{ padding: 16 }}>
          <h2 style={{ marginTop: 0, fontSize: 15 }}>Student requests ({requests?.length ?? 0})</h2>
          {!requests?.length ? (
            <p style={{ margin: 0, color: "var(--a-faint)", fontSize: 13 }}>Nobody is waiting. People with a school email confirm themselves.</p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
              {requests.map((r) => (
                <li key={r.user_id} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 13 }}>
                    <b>{name(r.user_id)}</b> · {r.school}
                    <br />
                    <span style={{ color: "var(--a-muted)" }}>{r.note}</span>
                  </span>
                  <form action={decideStudent}>
                    <input type="hidden" name="user_id" value={r.user_id} />
                    <input type="hidden" name="approve" value="1" />
                    <button className="et-btn et-btn-sm et-btn-primary" type="submit">
                      Approve
                    </button>
                  </form>
                  <form action={decideStudent}>
                    <input type="hidden" name="user_id" value={r.user_id} />
                    <button className="et-btn et-btn-sm" type="submit">
                      Decline
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="et-card" style={{ padding: 16 }}>
          <h2 style={{ marginTop: 0, fontSize: 15 }}>Set someone&apos;s plan</h2>
          <ActionForm action={setUserPlan} className="et-form" toast>
            <div className="et-field">
              <label htmlFor="pl-email">Account email</label>
              <input id="pl-email" name="email" type="email" required />
            </div>
            <div className="et-field">
              <label htmlFor="pl-plan">Plan</label>
              <select id="pl-plan" name="plan" defaultValue="pro">
                <option value="free">Free</option>
                <option value="student">Student</option>
                <option value="pro">Pro</option>
              </select>
            </div>
            <SubmitButton>Save plan</SubmitButton>
          </ActionForm>
        </section>
      </div>

      <div className="et-card">
        <div className="et-table-wrap">
          <table className="et-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Owner</th>
                <th>Owner&apos;s plan</th>
                <th>Type</th>
                <th>Seen by</th>
                <th>People</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {(teams ?? []).map((t) => {
                const plan = planOf.get(t.owner_id) ?? "free";
                return (
                  <tr key={t.id}>
                    <td>{t.visibility === "public" ? <Link href={`/workspace/${t.id}`}>{t.title}</Link> : t.title}</td>
                    <td>{name(t.owner_id)}</td>
                    <td>{isPlan(plan) ? PLAN_LIMITS[plan].label : plan}</td>
                    <td>{PROJECT_TYPES.find((p) => p.value === t.project_type)?.label ?? t.project_type}</td>
                    <td>{t.visibility === "private" ? "Members only" : "Everyone"}</td>
                    <td>{count.get(t.id) ?? 0}</td>
                    <td>{t.status}</td>
                    <td>{day(t.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
