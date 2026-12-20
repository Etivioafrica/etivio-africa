import { Link2, Mail, RefreshCw, Shield, UserPlus, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { CopyLink } from "@/components/dash/CopyLink";
import { PROJECT_TYPES, ROLE_LABEL, type Team, type Workspace } from "@/lib/data/campus-teams";
import { inviteLinkToken, projectInvites } from "@/lib/data/workspaces";
import { siteUrl } from "@/lib/email/site";
import { cancelInvite, deleteProject, inviteMember, resendInvite, setInviteLink, setRole, transferOwnership, updateProject } from "../actions";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });

// Members tab: the people list (passed in), and for owners and admins: invite, open invites, the join link and roles.
export async function MembersPanel({ team, ws, userId, children }: { team: Team; ws: Workspace; userId: string; children: React.ReactNode }) {
  const [invites, linkToken] = team.canManage ? await Promise.all([projectInvites(team.id), inviteLinkToken(team.id)]) : [[], null];
  const people = ws.members.filter((m) => m.role !== "owner" && m.userId !== userId && (team.isOwner || m.role !== "admin"));
  return (
    <div className="et-tm-layout">
      <div className="et-tm-col">
        {team.canManage && (
          <section className="et-card et-tm-sec">
            <h2>
              <UserPlus size={15} /> Invite people
            </h2>
            <ActionForm action={inviteMember} className="et-tm-form" toast>
              <input type="hidden" name="team_id" value={team.id} />
              <div className="et-tm-invite">
                <input name="who" required maxLength={254} placeholder="Username or email address" aria-label="Username or email address" autoComplete="off" />
                <select name="role" defaultValue="member" aria-label="Role">
                  {team.isOwner && <option value="admin">Admin</option>}
                  <option value="member">Member</option>
                  <option value="guest">Guest</option>
                </select>
                <SubmitButton className="et-btn et-btn-primary">Invite</SubmitButton>
              </div>
              <small className="et-tm-hint">People with an Etivio account get a notification. An email address without an account gets an invite email and joins after signing up.</small>
            </ActionForm>
          </section>
        )}
        {children}
      </div>
      <aside className="et-tm-col">
        {team.canManage && (
          <section className="et-card et-tm-sec">
            <h2>
              <Link2 size={15} /> Invite link
            </h2>
            {linkToken ? (
              <>
                <input className="et-tm-linkbox" readOnly value={`${siteUrl()}/workspace/join/${linkToken}`} aria-label="Invite link" />
                <CopyLink path={`/workspace/join/${linkToken}`} label="Copy invite link" />
                <small className="et-tm-hint">Anyone with this link who is signed in joins as a member.</small>
                <div className="et-tm-actions">
                  <form action={setInviteLink}>
                    <input type="hidden" name="team_id" value={team.id} />
                    <input type="hidden" name="mode" value="new" />
                    <button className="et-btn et-btn-ghost et-btn-sm" type="submit">
                      <RefreshCw size={13} /> New link
                    </button>
                  </form>
                  <form action={setInviteLink}>
                    <input type="hidden" name="team_id" value={team.id} />
                    <input type="hidden" name="mode" value="off" />
                    <button className="et-btn et-btn-ghost et-btn-sm" type="submit">
                      Turn off
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <form action={setInviteLink}>
                <input type="hidden" name="team_id" value={team.id} />
                <input type="hidden" name="mode" value="on" />
                <button className="et-btn et-btn-ghost et-btn-sm" type="submit">
                  Create an invite link
                </button>
              </form>
            )}
          </section>
        )}

        {invites.length > 0 && (
          <section className="et-card et-tm-sec">
            <h2>
              <Mail size={15} /> Waiting to accept ({invites.length})
            </h2>
            <ul className="et-tm-list">
              {invites.map((i) => (
                <li key={i.id} className="et-tm-row">
                  <span style={{ flex: 1, minWidth: 0 }}>
                    {i.name ?? i.email}
                    <small>
                      {ROLE_LABEL[i.role]} · {i.expired ? "Expired" : `Expires ${day(i.expiresAt)}`}
                    </small>
                  </span>
                  {i.email && (
                    <form action={resendInvite}>
                      <input type="hidden" name="team_id" value={team.id} />
                      <input type="hidden" name="invite_id" value={i.id} />
                      <button className="et-tm-link-btn" type="submit" aria-label={`Send the invite to ${i.email} again`} title="Send again">
                        <RefreshCw size={14} />
                      </button>
                    </form>
                  )}
                  <form action={cancelInvite}>
                    <input type="hidden" name="team_id" value={team.id} />
                    <input type="hidden" name="invite_id" value={i.id} />
                    <button className="et-tm-link-btn" type="submit" aria-label="Cancel invite" title="Cancel invite">
                      <X size={14} />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}

        {team.canManage && people.length > 0 && (
          <section className="et-card et-tm-sec">
            <h2>
              <Shield size={15} /> Roles
            </h2>
            <small className="et-tm-hint">Admins manage people and settings. Guests can follow along, for clients or lecturers.</small>
            <ul className="et-tm-list">
              {people.map((m) => (
                <li key={m.userId} className="et-tm-row">
                  <span style={{ flex: 1, minWidth: 0 }}>{m.name}</span>
                  <form action={setRole} className="et-tm-role">
                    <input type="hidden" name="team_id" value={team.id} />
                    <input type="hidden" name="user_id" value={m.userId} />
                    <select name="role" defaultValue={m.role} aria-label={`Role for ${m.name}`}>
                      {team.isOwner && <option value="admin">Admin</option>}
                      <option value="member">Member</option>
                      <option value="guest">Guest</option>
                    </select>
                    <button className="et-btn et-btn-ghost et-btn-sm" type="submit">
                      Save
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}

// Settings tab: the basics for owners and admins; handing over and deleting for the owner.
export function SettingsPanel({ team, ws }: { team: Team; ws: Workspace }) {
  const others = ws.members.filter((m) => m.role !== "owner");
  return (
    <>
      <section className="et-card et-tm-sec">
        <h2>Project details</h2>
        <ActionForm action={updateProject} className="et-tm-form" toast>
          <input type="hidden" name="team_id" value={team.id} />
          <div className="et-field">
            <label htmlFor="pj-title">Name</label>
            <input id="pj-title" name="title" defaultValue={team.title} required minLength={4} maxLength={120} />
          </div>
          <div className="et-field">
            <label htmlFor="pj-goal">What it&apos;s about</label>
            <textarea id="pj-goal" name="goal" defaultValue={team.goal} required minLength={10} maxLength={2000} rows={4} />
          </div>
          <div className="et-field">
            <label htmlFor="pj-type">Type</label>
            <select id="pj-type" name="project_type" defaultValue={team.projectType}>
              {PROJECT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <fieldset className="et-field et-tm-radio">
            <legend>Who can see it</legend>
            <label>
              <input type="radio" name="visibility" value="private" defaultChecked={team.visibility === "private"} /> Private: only members and invited people
            </label>
            <label>
              <input type="radio" name="visibility" value="public" defaultChecked={team.visibility === "public"} /> Public: listed in open projects, people can ask to join
            </label>
          </fieldset>
          <SubmitButton className="et-btn et-btn-primary">Save</SubmitButton>
        </ActionForm>
      </section>

      {team.isOwner && others.length > 0 && (
        <section className="et-card et-tm-sec">
          <h2>Hand over the project</h2>
          <ActionForm action={transferOwnership} className="et-tm-form" toast>
            <input type="hidden" name="team_id" value={team.id} />
            <div className="et-field">
              <label htmlFor="pj-to">New owner</label>
              <select id="pj-to" name="user_id" required>
                {others.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="et-field">
              <label htmlFor="pj-tr">Type TRANSFER to confirm. You stay on as an admin.</label>
              <input id="pj-tr" name="confirm" required autoComplete="off" />
            </div>
            <SubmitButton className="et-btn et-btn-ghost">Hand over</SubmitButton>
          </ActionForm>
        </section>
      )}

      {team.isOwner && (
        <section className="et-card et-tm-sec">
          <h2>Delete the project</h2>
          <ActionForm action={deleteProject} className="et-tm-form" toast>
            <input type="hidden" name="team_id" value={team.id} />
            <div className="et-field">
              <label htmlFor="pj-del">Everything in it is deleted for everyone. Type the project&apos;s name to confirm.</label>
              <input id="pj-del" name="confirm" required autoComplete="off" placeholder={team.title} />
            </div>
            <SubmitButton className="et-btn et-btn-danger">Delete for good</SubmitButton>
          </ActionForm>
        </section>
      )}
    </>
  );
}
