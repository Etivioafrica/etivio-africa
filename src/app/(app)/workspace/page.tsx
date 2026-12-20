import { Suspense } from "react";
import Link from "next/link";
import { Check, Compass, FolderKanban, GraduationCap, Lock, Plus, Users, X } from "lucide-react";
import { PageHead } from "@/components/dash/ui";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { getCurrentUser } from "@/lib/auth";
import { PLAN_LIMITS, PROJECT_TYPES, ROLE_LABEL, myTeams, type TeamCard } from "@/lib/data/campus-teams";
import { getPlan, myInvites, ownedProjectCount, type PlanInfo } from "@/lib/data/workspaces";
import { answerInvite, requestStudent } from "./actions";
import "@/app/(app)/highway/campus.css";
import "@/app/(app)/highway/teams/teams.css";

export const metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Projects />
      </Suspense>
    </div>
  );
}

const limit = (n: number) => (Number.isFinite(n) ? String(n) : "Unlimited");

async function Projects() {
  const user = await getCurrentUser();
  const [invites, all, plan, owned] = await Promise.all([myInvites(user.id, user.email), myTeams(user.id), getPlan(user.id), ownedProjectCount(user.id)]);
  const active = all.filter((t) => t.mine?.status === "active" && t.status !== "archived");
  const pending = all.filter((t) => t.mine?.status === "pending");
  const archived = all.filter((t) => t.mine?.status === "active" && t.status === "archived");
  const atLimit = owned >= PLAN_LIMITS[plan.plan].projects;

  return (
    <>
      <PageHead title="Projects" sub="Work on anything with anyone: a class assignment, a startup, a team at work or your own idea.">
        <div className="et-tm-head-tools">
          <Link href="/highway/teams" className="et-btn et-btn-ghost">
            <Compass size={15} /> Open projects
          </Link>
          {atLimit ? (
            <a href="#plan" className="et-btn et-btn-primary">
              <Plus size={15} /> New project
            </a>
          ) : (
            <Link href="/workspace/new" className="et-btn et-btn-primary">
              <Plus size={15} /> New project
            </Link>
          )}
        </div>
      </PageHead>

      {invites.length > 0 && (
        <section className="et-card et-tm-sec" style={{ marginBottom: 16 }}>
          <h2>Invites ({invites.length})</h2>
          <ul className="et-tm-list">
            {invites.map((i) => (
              <li key={i.id} className="et-tm-row">
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{i.teamTitle}</b>
                  <small>
                    {i.invitedByName} invited you as {ROLE_LABEL[i.role].toLowerCase()}
                  </small>
                </span>
                <form action={answerInvite}>
                  <input type="hidden" name="token" value={i.token} />
                  <input type="hidden" name="accept" value="1" />
                  <button className="et-btn et-btn-sm et-btn-primary" type="submit">
                    <Check size={14} /> Accept
                  </button>
                </form>
                <form action={answerInvite}>
                  <input type="hidden" name="token" value={i.token} />
                  <button className="et-btn et-btn-ghost et-btn-sm" type="submit" aria-label={`Decline the invite to ${i.teamTitle}`}>
                    <X size={14} />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {active.length === 0 && pending.length === 0 ? (
        <div className="et-cps-empty">
          <span>
            <FolderKanban size={22} />
          </span>
          <b>No projects yet</b>
          <p>Create a project, then add people by username or email. Everything your team does stays in one place.</p>
          <Link href={atLimit ? "#plan" : "/workspace/new"} className="et-btn et-btn-primary et-btn-sm">
            <Plus size={14} /> New project
          </Link>
        </div>
      ) : (
        <div className="et-tm-grid">
          {[...active, ...pending].map((t) => (
            <ProjectTile key={t.id} team={t} />
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <details className="et-tm-archived">
          <summary>Archived ({archived.length})</summary>
          <div className="et-tm-grid">
            {archived.map((t) => (
              <ProjectTile key={t.id} team={t} />
            ))}
          </div>
        </details>
      )}

      <PlanCard plan={plan} owned={owned} />
    </>
  );
}

function ProjectTile({ team: t }: { team: TeamCard }) {
  const type = PROJECT_TYPES.find((p) => p.value === t.projectType)?.label ?? "Personal";
  const state = t.mine?.status === "pending" ? "Requested" : t.mine ? ROLE_LABEL[t.mine.role] : "";
  return (
    <Link href={`/workspace/${t.id}`} className="et-card et-tm-tile">
      <span className="et-tm-kind">
        {t.visibility === "private" && <Lock size={11} />} {type}
        {t.visibility === "public" ? " · Public" : ""}
      </span>
      <h3>{t.title}</h3>
      <p>{t.goal.length > 140 ? `${t.goal.slice(0, 138).trimEnd()}…` : t.goal}</p>
      <footer>
        <small>
          <Users size={12} /> {t.members} {t.members === 1 ? "person" : "people"} · by {t.ownerName}
        </small>
        <b className="et-tm-state is-mine">{state}</b>
      </footer>
    </Link>
  );
}

function PlanCard({ plan, owned }: { plan: PlanInfo; owned: number }) {
  const p = PLAN_LIMITS[plan.plan];
  return (
    <section id="plan" className="et-card et-tm-sec et-tm-plan">
      <h2>
        <GraduationCap size={15} /> Your plan: {p.label}
      </h2>
      <dl className="et-tm-brief">
        <dt>Projects you run</dt>
        <dd>
          {owned} of {limit(p.projects)}
        </dd>
        <dt>People per project</dt>
        <dd>{limit(p.members)}</dd>
        <dt>Storage</dt>
        <dd>{p.storageGb} GB</dd>
      </dl>
      {plan.plan === "free" && plan.studentStatus === "pending" && (
        <p style={{ margin: 0 }}>
          {plan.schoolEmail ? `We sent a confirmation link to ${plan.schoolEmail}. Open it to finish, or send it again below.` : "Thanks. An admin is checking your student request."}
        </p>
      )}
      {plan.plan === "free" && plan.studentStatus === "rejected" && <p style={{ margin: 0 }}>We couldn&apos;t confirm you as a student. Try again with your school email address.</p>}
      {plan.plan === "free" && (plan.studentStatus !== "pending" || plan.schoolEmail) && (
        <details className="et-tm-leave">
          <summary className="et-btn et-btn-ghost et-btn-sm">I&apos;m a student: get the free Student plan</summary>
          <ActionForm action={requestStudent} className="et-tm-form">
            <small className="et-tm-hint">
              Students get unlimited projects, up to {PLAN_LIMITS.student.members} people in each and {PLAN_LIMITS.student.storageGb} GB, free. Confirm with your school email, or ask us to check if
              you don&apos;t have one.
            </small>
            <div className="et-field">
              <label htmlFor="st-school">School</label>
              <input id="st-school" name="school" required maxLength={160} defaultValue={plan.school} placeholder="e.g. University of Lagos" />
            </div>
            <div className="et-field">
              <label htmlFor="st-email">School email (optional)</label>
              <input id="st-email" name="school_email" type="email" maxLength={254} defaultValue={plan.schoolEmail ?? ""} placeholder="you@unilag.edu.ng" />
            </div>
            <div className="et-field">
              <label htmlFor="st-note">No school email? Tell us your course and year</label>
              <textarea id="st-note" name="note" maxLength={500} rows={2} defaultValue={plan.note} />
            </div>
            <SubmitButton className="et-btn et-btn-primary">Confirm</SubmitButton>
          </ActionForm>
        </details>
      )}
      {plan.plan !== "pro" && <small className="et-tm-hint">Companies and startups: Pro gives unlimited people and {PLAN_LIMITS.pro.storageGb} GB. Contact support to switch.</small>}
    </section>
  );
}
