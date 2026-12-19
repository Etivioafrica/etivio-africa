import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Search, Users } from "lucide-react";
import { PageHead } from "@/components/dash/ui";
import { ProjectTabs } from "@/app/(app)/learn/projects/ProjectTabs";
import { getCurrentUser } from "@/lib/auth";
import { campusOn } from "@/lib/data/campus";
import { TEAM_KINDS, isTeamKind, listTeams, type TeamCard } from "@/lib/data/campus-teams";
import "./teams.css";

export const metadata = { title: "Open projects" };

type Props = { searchParams: Promise<{ q?: string; kind?: string; tab?: string }> };

export default function TeamsPage({ searchParams }: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Teams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Teams({ searchParams }: Props) {
  const [sp, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!(await campusOn())) redirect("/learn");
  const kind = sp.kind && isTeamKind(sp.kind) ? sp.kind : undefined;
  const mine = sp.tab === "mine";
  const published = sp.tab === "published";
  const q = sp.q?.trim().replace(/\s+/g, " ").slice(0, 80) || undefined;
  const teams = await listTeams(user.id, { q, kind, mine, published });

  const href = (next: Partial<{ kind: string; tab: string; q: string }>) => {
    const p = new URLSearchParams();
    const merged = { kind: kind ?? "", tab: mine ? "mine" : published ? "published" : "", q: q ?? "", ...next };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/highway/teams?${s}` : "/highway/teams";
  };

  return (
    <>
      <ProjectTabs on="teams" />
      <PageHead title="Open projects" sub="Solve real problems with other learners. Start a project with clear terms, or join one that needs your skills.">
        <Link href="/highway/teams/new" className="et-btn et-btn-primary">
          <Plus size={15} /> Start a project
        </Link>
      </PageHead>

      <div className="et-tm-bar">
        <nav className="et-cps-tabs" aria-label="Open projects">
          <Link href={href({ tab: "", kind: "" })} className={!mine && !published && !kind ? "is-on" : ""}>
            All open
          </Link>
          {TEAM_KINDS.map((k) => (
            <Link key={k.value} href={href({ tab: "", kind: k.value })} className={!mine && !published && kind === k.value ? "is-on" : ""}>
              {k.label}
            </Link>
          ))}
          <Link href={href({ tab: "published", kind: "" })} className={published ? "is-on" : ""}>
            Published
          </Link>
          <Link href={href({ tab: "mine", kind: "" })} className={mine ? "is-on" : ""}>
            My projects
          </Link>
        </nav>
        <form action="/highway/teams" role="search" className="et-cps-search">
          {kind && <input type="hidden" name="kind" value={kind} />}
          {(mine || published) && <input type="hidden" name="tab" value={mine ? "mine" : "published"} />}
          <Search size={16} />
          <input type="search" name="q" defaultValue={q ?? ""} placeholder="Search projects" aria-label="Search projects" maxLength={80} />
        </form>
      </div>

      {teams.length === 0 ? (
        <div className="et-cps-empty">
          <span>
            <Users size={22} />
          </span>
          <b>{mine ? "You're not in a project yet" : published ? "Nothing published yet" : q ? `No project matches "${q}"` : "No open projects yet"}</b>
          <p>{mine ? "Start one, or join a project that needs what you can do." : published ? "Finished projects show here with what they made and who made them." : "Be the first: start a project and invite other learners to build with you."}</p>
          <Link href="/highway/teams/new" className="et-btn et-btn-primary et-btn-sm">
            <Plus size={14} /> Start a project
          </Link>
        </div>
      ) : (
        <div className="et-tm-grid">
          {teams.map((t) => (
            <TeamTile key={t.id} team={t} />
          ))}
        </div>
      )}
    </>
  );
}

function TeamTile({ team: t }: { team: TeamCard }) {
  const kind = TEAM_KINDS.find((k) => k.value === t.kind)?.label ?? "Project";
  const left = Math.max(0, t.maxMembers - t.members);
  const state = t.mine?.status === "active" ? "You're in" : t.mine?.status === "pending" ? "Requested" : t.status === "published" ? "Published" : t.status === "done" ? "Finished" : t.status === "archived" ? "Archived" : t.status === "closed" ? "Closed" : left === 0 ? "Full" : `${left} ${left === 1 ? "place" : "places"} left`;
  return (
    <Link href={`/highway/teams/${t.id}`} className="et-card et-tm-tile">
      <span className="et-tm-kind">{kind}</span>
      <h3>{t.title}</h3>
      {t.commitment && <small className="et-tm-course">{t.commitment}{t.joinMode === "open" ? " · anyone can join" : ""}</small>}
      <p>{t.goal.length > 140 ? `${t.goal.slice(0, 138).trimEnd()}…` : t.goal}</p>
      {t.lookingFor && (
        <p className="et-tm-need">
          <b>Looking for:</b> {t.lookingFor}
        </p>
      )}
      {t.skills.length > 0 && (
        <span className="et-tm-skills">
          {t.skills.slice(0, 4).map((s) => (
            <i key={s}>{s}</i>
          ))}
        </span>
      )}
      <footer>
        <small>
          <Users size={12} /> {t.members}/{t.maxMembers} · by {t.ownerName}
        </small>
        <b className={`et-tm-state${t.mine ? " is-mine" : ""}`}>{state}</b>
      </footer>
      {t.courseTitle && <small className="et-tm-course">From {t.courseTitle}</small>}
    </Link>
  );
}
