import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Settings, Check, ExternalLink, Flag, Link2, ListChecks, MessagesSquare, Rocket, Trash2, UserMinus, Users, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { Avatar } from "@/components/dash/Avatar";
import { getCurrentUser } from "@/lib/auth";
import { coursesFor } from "@/lib/data/loop";
import { MILESTONE_STATUS, PROJECT_TYPES, ROLE_LABEL, TEAM_KINDS, getTeam, getWorkspace, isEnded, publishedView, type Team, type Workspace } from "@/lib/data/campus-teams";
import { addLink, addMilestone, addTask, decideRequest, deleteLink, deleteMilestone, deletePost, deleteTask, leaveTeam, postMessage, publishTeam, removeMember, requestToJoin, setMilestone, setTeamStatus, toggleTask, updateTeam } from "@/app/(app)/highway/teams/actions";
import { MembersPanel, SettingsPanel } from "./panels";
import "@/app/(app)/highway/campus.css";
import "@/app/(app)/highway/teams/teams.css";

export const metadata = { title: "Project" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> };

export default function TeamPage({ params, searchParams }: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <TeamView params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const when = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });

async function TeamView({ params, searchParams }: Props) {
  const [{ id }, { tab: rawTab }, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const team = await getTeam(id, user.id);
  if (!team) notFound();
  const ws = team.isMember ? await getWorkspace(team.id, user.id, team.canManage) : null;
  const tab = ws && rawTab === "members" ? "members" : ws && team.canManage && rawTab === "settings" ? "settings" : "overview";
  const [pub, courses] = await Promise.all([team.status === "published" ? publishedView(team.id) : Promise.resolve(null), coursesFor({ skills: team.skills, text: `${team.title} ${team.deliverable}` })]);
  const kind = team.visibility === "private" ? `${PROJECT_TYPES.find((t) => t.value === team.projectType)?.label ?? "Personal"} · Private` : (TEAM_KINDS.find((k) => k.value === team.kind)?.label ?? "Project");
  const statusText = { open: "", closed: " · Closed to new people", done: " · Finished", published: " · Published", archived: " · Archived" }[team.status];

  return (
    <>
      <Link href="/workspace" className="et-back">
        <ArrowLeft size={14} />
        Projects
      </Link>
      <header className="et-tm-head">
        <div>
          <span className="et-tm-kind">{kind}</span>
          <h1>{team.title}</h1>
          <p>
            Started by {team.ownerName} · {team.members}
            {team.maxMembers < 100000 ? `/${team.maxMembers}` : ""} people
            {team.role ? ` · You're ${ROLE_LABEL[team.role].toLowerCase()}` : ""}
            {team.courseTitle ? ` · ${team.courseTitle}` : ""}
            {statusText}
          </p>
          {team.fromPostId && (
            <p>
              <Link href={`/highway/${team.fromPostId}`}>Started from a Highway question</Link>
            </p>
          )}
          {team.hidden && <p className="et-tm-held">This team is being checked and only you can see it for now.</p>}
        </div>
        {team.mine?.status === "pending" && !team.isOwner && (
          <form action={leaveTeam}>
            <input type="hidden" name="team_id" value={team.id} />
            <button className="et-btn et-btn-sm" type="submit">
              Cancel request
            </button>
          </form>
        )}
        {team.mine?.status === "active" && !team.isOwner && (
          <details className="et-tm-leave">
            <summary className="et-btn et-btn-sm">Leave project</summary>
            <form action={leaveTeam} className="et-tm-form">
              <input type="hidden" name="team_id" value={team.id} />
              <div className="et-field">
                <label htmlFor="tm-contrib">What did you work on? (optional, shown as your credit)</label>
                <input id="tm-contrib" name="contribution" maxLength={300} placeholder="e.g. Designed the sign-up screens" />
              </div>
              <button className="et-btn et-btn-sm" type="submit">
                Leave and keep my credit
              </button>
            </form>
          </details>
        )}
      </header>

      {ws && (
        <nav className="et-tabs et-tm-tabs" aria-label="Project sections">
          <Link href={`/workspace/${team.id}`} className={tab === "overview" ? "is-on" : undefined}>
            <ListChecks size={14} /> Overview
          </Link>
          <Link href={`/workspace/${team.id}?tab=members`} className={tab === "members" ? "is-on" : undefined}>
            <Users size={14} /> Members <small>{team.members}</small>
          </Link>
          {team.canManage && (
            <Link href={`/workspace/${team.id}?tab=settings`} className={tab === "settings" ? "is-on" : undefined}>
              <Settings size={14} /> Settings
            </Link>
          )}
        </nav>
      )}

      {ws && tab === "members" ? (
        <MembersPanel team={team} ws={ws} userId={user.id}>
          <Members team={team} ws={ws} userId={user.id} />
        </MembersPanel>
      ) : ws && tab === "settings" ? (
        <div className="et-tm-layout">
          <div className="et-tm-col">
            <SettingsPanel team={team} ws={ws} />
          </div>
          <aside className="et-tm-col">{team.isOwner && <OwnerTools team={team} />}</aside>
        </div>
      ) : (
      <div className="et-tm-layout">
        <div className="et-tm-col">
          {pub && <Published team={team} pub={pub} />}
          <section className="et-card et-tm-sec">
            <h2>About this project</h2>
            <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{team.goal}</p>
            {team.lookingFor && (
              <p style={{ margin: 0 }}>
                <b>Looking for:</b> {team.lookingFor}
              </p>
            )}
            {team.skills.length > 0 && (
              <span className="et-tm-skills">
                {team.skills.map((s) => (
                  <Link key={s} href={`/search?type=course&q=${encodeURIComponent(s)}`} title={`Courses on ${s}`}>
                    <i>{s}</i>
                  </Link>
                ))}
              </span>
            )}
            {(team.deliverable || team.commitment || team.rules) && (
              <dl className="et-tm-brief">
                {team.deliverable && (
                  <>
                    <dt>What we will deliver</dt>
                    <dd>{team.deliverable}</dd>
                  </>
                )}
                {team.commitment && (
                  <>
                    <dt>Time asked of each person</dt>
                    <dd>{team.commitment}</dd>
                  </>
                )}
                {team.rules && (
                  <>
                    <dt>How we work</dt>
                    <dd>{team.rules}</dd>
                  </>
                )}
                <dt>Joining</dt>
                <dd>{team.joinMode === "open" ? "Anyone can join straight away" : "The owner approves each person"}</dd>
              </dl>
            )}
          </section>

          {ws ? (
            <Workspace team={team} ws={ws} userId={user.id} />
          ) : team.visibility === "private" ? (
            <section className="et-card et-tm-sec">
              <h2>This project is private</h2>
              <p style={{ margin: 0 }}>You've been invited. Accept the invite under Projects to see the work.</p>
              <Link href="/workspace" className="et-btn et-btn-sm et-btn-primary" style={{ alignSelf: "flex-start" }}>
                Go to my invites
              </Link>
            </section>
          ) : (
            <JoinBox team={team} />
          )}
        </div>

        <aside className="et-tm-col">
          {ws && <Members team={team} ws={ws} userId={user.id} />}
          {courses.length > 0 && (
            <section className="et-card et-tm-sec">
              <h2>Learn the skills</h2>
              <ul className="et-tm-list">
                {courses.map((c) => (
                  <li key={c.id} className="et-tm-row">
                    <Link href={`/courses/${c.slug}`}>{c.title}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
      )}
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
    if (team.status === "published") return null;
    return (
      <section className="et-card et-tm-sec">
        <h2>{isEnded(team.status) ? "This project has ended" : "This project is closed"}</h2>
        <p style={{ margin: 0 }}>It isn&apos;t taking new people. <Link href="/highway/teams">Find another project</Link>.</p>
      </section>
    );
  }
  if (team.full) {
    return (
      <section className="et-card et-tm-sec">
        <h2>Team is full</h2>
        <p style={{ margin: 0 }}>
          All {team.maxMembers} places are taken. <Link href="/highway/teams">Find another project</Link>.
        </p>
      </section>
    );
  }
  return (
    <section className="et-card et-tm-sec">
      <h2>{team.joinMode === "open" ? "Join this project" : "Ask to join"}</h2>
      <Terms team={team} />
      <ActionForm action={requestToJoin} className="et-tm-form">
        <input type="hidden" name="team_id" value={team.id} />
        <div className="et-field">
          <label htmlFor="tm-msg">Tell {team.ownerName} what you can bring (optional)</label>
          <textarea id="tm-msg" name="message" rows={3} maxLength={500} placeholder="Your skills, and how much time you have." />
        </div>
        <label className="et-tm-accept">
          <input type="checkbox" name="accept_terms" value="1" required />
          <span>I have read the terms and the way this project works, and I accept them.</span>
        </label>
        <SubmitButton pendingLabel={team.joinMode === "open" ? "Joining…" : "Sending…"}>{team.joinMode === "open" ? "Accept and join" : "Accept and ask to join"}</SubmitButton>
      </ActionForm>
    </section>
  );
}

function Workspace({ team, ws, userId }: { team: Team; ws: Workspace; userId: string }) {
  return (
    <>
      <section className="et-card et-tm-sec">
        <h2>
          <Flag size={15} /> Milestones
        </h2>
        {ws.milestones.length === 0 ? (
          <p style={{ margin: 0, color: "var(--et-muted, #64748b)" }}>No milestones yet. Add the big steps on the way to the deliverable.</p>
        ) : (
          <ul className="et-tm-list">
            {ws.milestones.map((m) => (
              <li key={m.id} className={`et-tm-row et-tm-ms is-${m.status}`}>
                <span style={{ flex: 1 }}>
                  {m.title}
                  {m.dueOn && <small>Due {when(m.dueOn)}</small>}
                </span>
                <form action={setMilestone} className="et-tm-ms-steps">
                  <input type="hidden" name="team_id" value={team.id} />
                  <input type="hidden" name="milestone_id" value={m.id} />
                  {MILESTONE_STATUS.map((st) => (
                    <button key={st.value} type="submit" name="status" value={st.value} className={m.status === st.value ? "is-on" : ""} aria-pressed={m.status === st.value}>
                      {st.label}
                    </button>
                  ))}
                </form>
                <form action={deleteMilestone}>
                  <input type="hidden" name="team_id" value={team.id} />
                  <input type="hidden" name="milestone_id" value={m.id} />
                  <button className="et-tm-link-btn" type="submit" aria-label="Delete milestone">
                    <Trash2 size={14} />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addMilestone} className="et-tm-add" toast>
          <input type="hidden" name="team_id" value={team.id} />
          <input name="title" placeholder="Add a milestone" maxLength={200} required aria-label="Milestone" />
          <input name="due_on" type="date" aria-label="Due date (optional)" />
          <SubmitButton pendingLabel="Adding…">Add</SubmitButton>
        </ActionForm>
      </section>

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
          <Link2 size={15} /> Links and output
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
              <small>{ROLE_LABEL[m.role]}{m.userId === userId ? " (you)" : ""}</small>
            </span>
            {team.canManage && m.role !== "owner" && (team.isOwner || m.role !== "admin") && m.userId !== userId && (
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
      {ws.past.length > 0 && (
        <>
          <h2>Past contributors</h2>
          <ul className="et-tm-list">
            {ws.past.map((m) => (
              <li key={m.userId} className="et-tm-row">
                <Avatar src={m.avatar} initial={m.name.charAt(0).toUpperCase()} seed={m.name} className="et-cps-face is-xs" />
                <span style={{ flex: 1 }}>
                  {m.username ? <Link href={`/u/${m.username}`}>{m.name}</Link> : m.name}
                  <small>{m.contribution || "Contributed"}</small>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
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
      <h2>Run the project</h2>
      <div className="et-tm-add">
        {(team.status === "closed" || team.status === "archived") && next("open", "Open to new people")}
        {team.status === "open" && next("closed", "Close to new people")}
        {team.status !== "archived" && team.status !== "published" && next("archived", "Archive")}
      </div>
      {team.status !== "published" && (
        <details>
          <summary>
            <Rocket size={13} /> Publish the result
          </summary>
          <ActionForm action={publishTeam} className="et-tm-form">
            <input type="hidden" name="team_id" value={team.id} />
            <div className="et-field">
              <label htmlFor="tm-outcome">What did the project make?</label>
              <textarea id="tm-outcome" name="outcome" required minLength={20} maxLength={3000} rows={4} placeholder="What you built, who it helps, and what you learned. Add the links (live site, files, repository) under Links and output first." />
            </div>
            <SubmitButton pendingLabel="Publishing…">Publish</SubmitButton>
          </ActionForm>
        </details>
      )}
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
          <BriefFields team={team} />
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

// The up-front terms people accept before joining. Shown on the join box.
function Terms({ team }: { team: Team }) {
  const rows = [
    ["Ownership", team.terms.ownership || "Everyone who contributes shares the result. Nobody can sell it without asking the others."],
    ["Credit", team.terms.credit || "Everyone who contributes is named on the published project, even if they leave early."],
    ["Payment", team.terms.payment || "Unpaid. This is a learning project."],
    ["Time", team.commitment || "As much as you can give. Tell the team if you need to step back."],
  ];
  return (
    <dl className="et-tm-brief et-tm-terms">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
      <p>Contact details stay private. Talk in the project thread.</p>
    </dl>
  );
}

// A published project: its write-up, output links, milestones reached and everyone who made it.
function Published({ team, pub }: { team: Team; pub: Awaited<ReturnType<typeof publishedView>> }) {
  return (
    <section className="et-card et-tm-sec et-tm-published">
      <h2>
        <Rocket size={15} /> Published{team.publishedAt ? ` ${when(team.publishedAt)}` : ""}
      </h2>
      <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{team.outcome}</p>
      {pub.links.length > 0 && (
        <ul className="et-tm-list">
          {pub.links.map((l) => (
            <li key={l.id} className="et-tm-row">
              <a href={l.url} target="_blank" rel="noopener noreferrer nofollow ugc">
                {l.title} <ExternalLink size={12} />
              </a>
            </li>
          ))}
        </ul>
      )}
      {pub.milestones.length > 0 && (
        <p style={{ margin: 0 }}>
          <b>Milestones reached:</b> {pub.milestones.filter((m) => m.status === "done").length} of {pub.milestones.length}
        </p>
      )}
      <h3>Made by</h3>
      <ul className="et-tm-credits">
        {pub.credits.map((c) => (
          <li key={c.userId}>
            <Avatar src={c.avatar} initial={c.name.charAt(0).toUpperCase()} seed={c.name} className="et-cps-face is-xs" />
            <span>
              {c.username ? <Link href={`/u/${c.username}`}>{c.name}</Link> : c.name}
              <small>{c.role === "owner" ? "Started the project" : c.contribution || "Contributor"}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The brief fields, shared by the edit form.
function BriefFields({ team }: { team: Team }) {
  return (
    <>
      <div className="et-field">
        <label htmlFor="tm-e-deliv">What will you deliver?</label>
        <textarea id="tm-e-deliv" name="deliverable" defaultValue={team.deliverable} maxLength={1000} rows={2} />
      </div>
      <div className="et-field">
        <label htmlFor="tm-e-time">Time asked of each person</label>
        <input id="tm-e-time" name="commitment" defaultValue={team.commitment} maxLength={200} />
      </div>
      <div className="et-field">
        <label htmlFor="tm-e-rules">How you work together</label>
        <textarea id="tm-e-rules" name="rules" defaultValue={team.rules} maxLength={1500} rows={2} />
      </div>
      <div className="et-field">
        <label htmlFor="tm-e-join">Who can join</label>
        <select id="tm-e-join" name="join_mode" defaultValue={team.joinMode}>
          <option value="approval">I approve each person</option>
          <option value="open">Anyone can join straight away</option>
        </select>
      </div>
      <div className="et-field">
        <label htmlFor="tm-e-own">Ownership</label>
        <input id="tm-e-own" name="terms_ownership" defaultValue={team.terms.ownership} maxLength={500} />
      </div>
      <div className="et-field">
        <label htmlFor="tm-e-credit">Credit</label>
        <input id="tm-e-credit" name="terms_credit" defaultValue={team.terms.credit} maxLength={500} />
      </div>
      <div className="et-field">
        <label htmlFor="tm-e-pay">Payment</label>
        <input id="tm-e-pay" name="terms_payment" defaultValue={team.terms.payment} maxLength={500} />
      </div>
    </>
  );
}
