import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Check, ExternalLink, Link2, ListChecks, MessagesSquare, Trash2, UserMinus, Users, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { Avatar } from "@/components/dash/Avatar";
import { getCurrentUser } from "@/lib/auth";
import { campusOn } from "@/lib/data/campus";
import { TEAM_KINDS, getTeam, getWorkspace, type Team, type Workspace } from "@/lib/data/campus-teams";
import { addLink, addTask, decideRequest, deleteLink, deletePost, deleteTask, leaveTeam, postMessage, removeMember, requestToJoin, setTeamStatus, toggleTask, updateTeam } from "../actions";
import "../teams.css";

export const metadata = { title: "Team" };

type Props = { params: Promise<{ id: string }> };

export default function TeamPage({ params }: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <TeamView params={params} />
      </Suspense>
    </div>
  );
}

const when = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });

async function TeamView({ params }: Props) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  if (!(await campusOn())) redirect("/learn");
  const team = await getTeam(id, user.id);
  if (!team) notFound();
  const ws = team.isMember ? await getWorkspace(team.id, user.id, team.isOwner) : null;
  const kind = TEAM_KINDS.find((k) => k.value === team.kind)?.label ?? "Team";

  return (
    <>
      <Link href="/highway/teams" className="et-back">
        <ArrowLeft size={14} />
        Teams
      </Link>
      <header className="et-tm-head">
        <div>
          <span className="et-tm-kind">{kind}</span>
          <h1>{team.title}</h1>
          <p>
            Started by {team.ownerName} · {team.members}/{team.maxMembers} people
            {team.courseTitle ? ` · ${team.courseTitle}` : ""}
            {team.status === "closed" ? " · Closed to new people" : team.status === "done" ? " · Finished" : ""}
          </p>
          {team.hidden && <p className="et-tm-held">This team is being checked and only you can see it for now.</p>}
        </div>
        {team.mine && !team.isOwner && (
          <form action={leaveTeam}>
            <input type="hidden" name="team_id" value={team.id} />
            <button className="et-btn et-btn-sm" type="submit">
              {team.mine.status === "pending" ? "Cancel request" : "Leave team"}
            </button>
          </form>
        )}
      </header>

      <div className="et-tm-layout">
        <div className="et-tm-col">
          <section className="et-card et-tm-sec">
            <h2>About this team</h2>
            <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{team.goal}</p>
            {team.lookingFor && (
              <p style={{ margin: 0 }}>
                <b>Looking for:</b> {team.lookingFor}
              </p>
            )}
            {team.skills.length > 0 && (
              <span className="et-tm-skills">
                {team.skills.map((s) => (
                  <i key={s}>{s}</i>
                ))}
              </span>
            )}
          </section>

          {ws ? <Workspace team={team} ws={ws} userId={user.id} /> : <JoinBox team={team} />}
        </div>

        <aside className="et-tm-col">
          {ws && <Members team={team} ws={ws} userId={user.id} />}
          {team.isOwner && <OwnerTools team={team} />}
        </aside>
      </div>
    </>
  );
}

function JoinBox({ team }: { team: Team }) {
  if (team.mine?.status === "pending") {
    return (
      <section className="et-card et-tm-sec">
        <h2>Request sent</h2>
        <p style={{ margin: 0 }}>The owner will look at your request. You&apos;ll get a notification when they reply, and the team&apos;s workspace opens for you then.</p>
      </section>
    );
  }
  if (team.status !== "open") {
    return (
      <section className="et-card et-tm-sec">
        <h2>{team.status === "done" ? "This team has finished" : "This team is closed"}</h2>
        <p style={{ margin: 0 }}>It isn&apos;t taking new people. <Link href="/highway/teams">Find another team</Link>.</p>
      </section>
    );
  }
  if (team.full) {
    return (
      <section className="et-card et-tm-sec">
        <h2>Team is full</h2>
        <p style={{ margin: 0 }}>
          All {team.maxMembers} places are taken. <Link href="/highway/teams">Find another team</Link>.
        </p>
      </section>
    );
  }
  return (
    <section className="et-card et-tm-sec">
      <h2>Ask to join</h2>
      <ActionForm action={requestToJoin} className="et-tm-form">
        <input type="hidden" name="team_id" value={team.id} />
        <div className="et-field">
          <label htmlFor="tm-msg">Tell {team.ownerName} what you can bring (optional)</label>
          <textarea id="tm-msg" name="message" rows={3} maxLength={500} placeholder="Your skills, and how much time you have." />
        </div>
        <SubmitButton pendingLabel="Sending…">Ask to join</SubmitButton>
      </ActionForm>
    </section>
  );
}

function Workspace({ team, ws, userId }: { team: Team; ws: Workspace; userId: string }) {
  return (
    <>
      <section className="et-card et-tm-sec">
        <h2>
          <ListChecks size={15} /> Tasks
        </h2>
        {ws.tasks.length === 0 ? (
          <p style={{ margin: 0, color: "var(--et-muted, #64748b)" }}>No tasks yet. Break the work into small steps and tick them off.</p>
        ) : (
          <ul className="et-tm-list">
            {ws.tasks.map((t) => (
              <li key={t.id} className={`et-tm-row et-tm-task${t.done ? " is-done" : ""}`}>
                <form action={toggleTask}>
                  <input type="hidden" name="team_id" value={team.id} />
                  <input type="hidden" name="task_id" value={t.id} />
                  <input type="hidden" name="done" value={t.done ? "0" : "1"} />
                  <button className="et-btn et-btn-sm" type="submit" aria-label={t.done ? "Mark as not done" : "Mark as done"}>
                    {t.done ? <Check size={14} /> : "Done"}
                  </button>
                </form>
                <span>
                  {t.title}
                  {t.assigneeName && <small>{t.assigneeName}</small>}
                </span>
                <form action={deleteTask}>
                  <input type="hidden" name="team_id" value={team.id} />
                  <input type="hidden" name="task_id" value={t.id} />
                  <button className="et-tm-link-btn" type="submit" aria-label="Delete task">
                    <Trash2 size={14} />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addTask} className="et-tm-add" toast>
          <input type="hidden" name="team_id" value={team.id} />
          <input name="title" placeholder="Add a task" maxLength={200} required aria-label="Task" />
          <select name="assignee_id" defaultValue="" aria-label="Who does it">
            <option value="">Anyone</option>
            {ws.members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </select>
          <SubmitButton pendingLabel="Adding…">Add</SubmitButton>
        </ActionForm>
      </section>

      <section className="et-card et-tm-sec">
        <h2>
          <Link2 size={15} /> Links
        </h2>
        {ws.links.length === 0 ? (
          <p style={{ margin: 0, color: "var(--et-muted, #64748b)" }}>Share the design, the repository or the document the team is using.</p>
        ) : (
          <ul className="et-tm-list">
            {ws.links.map((l) => (
              <li key={l.id} className="et-tm-row">
                <span>
                  <a href={l.url} target="_blank" rel="noopener noreferrer nofollow ugc">
                    {l.title} <ExternalLink size={12} />
                  </a>
                </span>
                {(team.isOwner || l.addedBy === userId) && (
                  <form action={deleteLink}>
                    <input type="hidden" name="team_id" value={team.id} />
                    <input type="hidden" name="link_id" value={l.id} />
                    <button className="et-tm-link-btn" type="submit" aria-label="Remove link">
                      <Trash2 size={14} />
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addLink} className="et-tm-add" toast>
          <input type="hidden" name="team_id" value={team.id} />
          <input name="title" placeholder="Name (optional)" maxLength={120} aria-label="Link name" />
          <input name="url" type="url" placeholder="https://" required maxLength={1000} aria-label="Link" />
          <SubmitButton pendingLabel="Adding…">Add</SubmitButton>
        </ActionForm>
      </section>

      <section className="et-card et-tm-sec">
        <h2>
          <MessagesSquare size={15} /> Team thread
        </h2>
        <ActionForm action={postMessage} className="et-tm-add" toast>
          <input type="hidden" name="team_id" value={team.id} />
          <input name="body" placeholder="Write to the team" maxLength={2000} required aria-label="Message" />
          <SubmitButton pendingLabel="Posting…">Post</SubmitButton>
        </ActionForm>
        {ws.posts.length === 0 ? (
          <p style={{ margin: 0, color: "var(--et-muted, #64748b)" }}>Nothing here yet. Say hello.</p>
        ) : (
          <ul className="et-tm-list">
            {ws.posts.map((p) => (
              <li key={p.id} className="et-tm-post">
                <header>
                  <span>
                    {p.authorName} · {when(p.createdAt)}
                  </span>
                  {(p.mine || team.isOwner) && (
                    <form action={deletePost}>
                      <input type="hidden" name="team_id" value={team.id} />
                      <input type="hidden" name="post_id" value={p.id} />
                      <button className="et-tm-link-btn" type="submit" aria-label="Delete message">
                        <Trash2 size={13} />
                      </button>
                    </form>
                  )}
                </header>
                <p>{p.body}</p>
                {p.hidden && <small className="et-tm-held">Waiting to be checked. Only you can see this.</small>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Members({ team, ws, userId }: { team: Team; ws: Workspace; userId: string }) {
  return (
    <section className="et-card et-tm-sec">
      <h2>
        <Users size={15} /> People ({ws.members.length}/{team.maxMembers})
      </h2>
      <ul className="et-tm-list">
        {ws.members.map((m) => (
          <li key={m.userId} className="et-tm-row">
            <Avatar src={m.avatar} initial={m.name.charAt(0).toUpperCase()} seed={m.name} className="et-cps-face is-xs" />
            <span style={{ flex: 1 }}>
              {m.username ? <Link href={`/u/${m.username}`}>{m.name}</Link> : m.name}
              <small>{m.role === "owner" ? "Owner" : "Member"}{m.userId === userId ? " (you)" : ""}</small>
            </span>
            {team.isOwner && m.role !== "owner" && (
              <form action={removeMember}>
                <input type="hidden" name="team_id" value={team.id} />
                <input type="hidden" name="user_id" value={m.userId} />
                <button className="et-tm-link-btn" type="submit" aria-label={`Remove ${m.name}`}>
                  <UserMinus size={14} />
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
      {ws.requests.length > 0 && (
        <>
          <h2>Asking to join ({ws.requests.length})</h2>
          <ul className="et-tm-list">
            {ws.requests.map((r) => (
              <li key={r.userId} className="et-tm-row">
                <span style={{ flex: 1 }}>
                  {r.name}
                  {r.message && <small>{r.message}</small>}
                </span>
                <form action={decideRequest}>
                  <input type="hidden" name="team_id" value={team.id} />
                  <input type="hidden" name="user_id" value={r.userId} />
                  <input type="hidden" name="approve" value="1" />
                  <button className="et-btn et-btn-sm et-btn-primary" type="submit" disabled={team.full} title={team.full ? "The team is full" : undefined}>
                    <Check size={14} />
                  </button>
                </form>
                <form action={decideRequest}>
                  <input type="hidden" name="team_id" value={team.id} />
                  <input type="hidden" name="user_id" value={r.userId} />
                  <button className="et-btn et-btn-sm" type="submit" aria-label="Decline">
                    <X size={14} />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function OwnerTools({ team }: { team: Team }) {
  const next = (status: string, label: string) => (
    <form action={setTeamStatus}>
      <input type="hidden" name="team_id" value={team.id} />
      <input type="hidden" name="status" value={status} />
      <button className="et-btn et-btn-sm" type="submit">
        {label}
      </button>
    </form>
  );
  return (
    <section className="et-card et-tm-sec">
      <h2>Run the team</h2>
      <div className="et-tm-add">
        {team.status !== "open" && next("open", "Open to new people")}
        {team.status === "open" && next("closed", "Close to new people")}
        {team.status !== "done" && next("done", "Mark as finished")}
      </div>
      <details>
        <summary>Edit details</summary>
        <ActionForm action={updateTeam} className="et-tm-form">
          <input type="hidden" name="team_id" value={team.id} />
          <div className="et-field">
            <label htmlFor="tm-e-title">Team name</label>
            <input id="tm-e-title" name="title" defaultValue={team.title} required minLength={4} maxLength={120} />
          </div>
          <div className="et-field">
            <label htmlFor="tm-e-goal">What is the team for?</label>
            <textarea id="tm-e-goal" name="goal" defaultValue={team.goal} required minLength={10} maxLength={2000} rows={4} />
          </div>
          <div className="et-field">
            <label htmlFor="tm-e-need">Looking for</label>
            <input id="tm-e-need" name="looking_for" defaultValue={team.lookingFor} maxLength={300} />
          </div>
          <div className="et-field">
            <label htmlFor="tm-e-skills">Skills (commas)</label>
            <input id="tm-e-skills" name="skills" defaultValue={team.skills.join(", ")} maxLength={400} />
          </div>
          <div className="et-field">
            <label htmlFor="tm-e-stage">Stage</label>
            <select id="tm-e-stage" name="stage" defaultValue={team.stage}>
              <option value="idea">Idea</option>
              <option value="planning">Planning</option>
              <option value="building">Building</option>
              <option value="launched">Launched</option>
            </select>
          </div>
          <div className="et-field">
            <label htmlFor="tm-e-roles">Open roles</label>
            <input id="tm-e-roles" name="open_roles" type="number" min={0} max={50} defaultValue={team.openRoles} />
          </div>
          <div className="et-field">
            <label htmlFor="tm-e-max">Most people</label>
            <input id="tm-e-max" name="max_members" type="number" min={Math.max(2, team.members)} max={50} defaultValue={team.maxMembers} />
          </div>
          <SubmitButton>Save</SubmitButton>
        </ActionForm>
      </details>
    </section>
  );
}
