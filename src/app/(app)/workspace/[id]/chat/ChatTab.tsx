import { Plus, Settings2 } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import type { Team, Workspace } from "@/lib/data/campus-teams";
import { channelMessages, channelPeople, channelsFor } from "@/lib/data/project-chat";
import { addToChannel, archiveChannel, createChannel, deleteChannel, removeFromChannel, updateChannel } from "../../chat-actions";
import { ProjectChat } from "./ProjectChat";
import "./chat.css";

// The Chat tab: channels on the left, the open channel's messages, and a thread or pins panel on the right.
export async function ChatTab({ team, ws, userId, channel, thread }: { team: Team; ws: Workspace; userId: string; channel?: string; thread?: string }) {
  const role = team.role ?? "member";
  const since = ws.members.find((m) => m.userId === userId)?.joinedAt ?? null;
  const channels = await channelsFor(team.id, userId, role, since);
  const current = channels.find((c) => c.name === channel) ?? channels.find((c) => !c.archived) ?? null;
  if (!current)
    return (
      <section className="et-card et-tm-sec">
        <h2>No channels yet</h2>
        <p style={{ margin: 0 }}>As a guest you see the channels you&apos;re added to. Ask an owner or admin to add you to one.</p>
      </section>
    );

  const [{ messages, more }, added] = await Promise.all([channelMessages(current.id, userId), channelPeople(current.id)]);
  const people = ws.members.map((m) => ({ id: m.userId, name: m.name, username: m.username, avatar: m.avatar, role: m.role }));
  const manage = team.canManage || (current.private && current.createdBy === userId);
  const inChannel = people.filter((x) => added.includes(x.id));
  // Who can be added: everyone for a private channel; guests only for a public one (members see public channels anyway).
  const addable = people.filter((x) => !added.includes(x.id) && (current.private || x.role === "guest"));

  const addChannel =
    role === "guest" ? null : (
      <details className="et-pc-add">
        <summary>
          <Plus size={13} /> Add channel
        </summary>
        <ActionForm action={createChannel} className="et-pc-form" toast>
          <input type="hidden" name="team_id" value={team.id} />
          <input name="name" placeholder="e.g. design" required maxLength={60} aria-label="Channel name" />
          <input name="topic" placeholder="What it's for (optional)" maxLength={250} aria-label="Topic" />
          {team.canManage ? (
            <label className="et-pc-check">
              <input type="checkbox" name="private" /> Private: only people I add
            </label>
          ) : (
            <>
              <input type="hidden" name="private" value="on" />
              <small>It will be private. Only owners and admins add public channels.</small>
            </>
          )}
          <SubmitButton pendingLabel="Creating…" className="et-btn et-btn-sm et-btn-primary">
            Create
          </SubmitButton>
        </ActionForm>
      </details>
    );

  const showMembers = current.private || inChannel.length > 0;
  const channelSettings =
    manage || current.private ? (
      <details className="et-pc-settings">
        <summary className="et-pc-icon" aria-label="Channel settings" title="Channel settings">
          <Settings2 size={16} />
        </summary>
        <div className="et-pc-drop">
          {manage && (
            <ActionForm action={updateChannel} className="et-pc-form" toast>
              <input type="hidden" name="channel_id" value={current.id} />
              {!current.isGeneral && <input name="name" defaultValue={current.name} required maxLength={60} aria-label="Channel name" />}
              <input name="topic" defaultValue={current.topic} placeholder="Topic" maxLength={250} aria-label="Topic" />
              <SubmitButton pendingLabel="Saving…" className="et-btn et-btn-sm et-btn-primary">
                Save
              </SubmitButton>
            </ActionForm>
          )}
          {showMembers && (
            <div className="et-pc-people">
              <b>{current.private ? "In this channel" : "Guests added"}</b>
              <ul>
                {inChannel.map((x) => (
                  <li key={x.id}>
                    <span>
                      {x.name}
                      {x.id === userId ? " (you)" : ""}
                    </span>
                    {(manage || x.id === userId) && (
                      <form action={removeFromChannel}>
                        <input type="hidden" name="channel_id" value={current.id} />
                        <input type="hidden" name="user_id" value={x.id} />
                        <button type="submit" className="et-tm-link-btn">
                          {x.id === userId ? "Leave" : "Remove"}
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              {manage && addable.length > 0 && (
                <ActionForm action={addToChannel} className="et-pc-form et-pc-inline" toast>
                  <input type="hidden" name="channel_id" value={current.id} />
                  <select name="user_id" aria-label="Person to add" required defaultValue="">
                    <option value="" disabled>
                      Add someone…
                    </option>
                    {addable.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                        {x.role === "guest" ? " (guest)" : ""}
                      </option>
                    ))}
                  </select>
                  <SubmitButton pendingLabel="Adding…" className="et-btn et-btn-sm">
                    Add
                  </SubmitButton>
                </ActionForm>
              )}
            </div>
          )}
          {manage && !current.isGeneral && (
            <>
              <form action={archiveChannel}>
                <input type="hidden" name="channel_id" value={current.id} />
                <button type="submit" className="et-btn et-btn-sm">
                  {current.archived ? "Bring back channel" : "Archive channel"}
                </button>
              </form>
              <form action={deleteChannel} className="et-pc-form">
                <input type="hidden" name="channel_id" value={current.id} />
                <small>To delete #{current.name} and all its messages, type its name.</small>
                <input name="confirm" placeholder={current.name} aria-label="Type the channel name to delete it" />
                <button type="submit" className="et-btn et-btn-sm et-btn-danger">
                  Delete channel
                </button>
              </form>
            </>
          )}
        </div>
      </details>
    ) : null;

  return (
    <ProjectChat
      key={current.id}
      teamId={team.id}
      viewerId={userId}
      canManage={team.canManage}
      channels={channels}
      current={current}
      initial={messages}
      more={more}
      people={people}
      openThread={thread && /^[0-9a-f-]{36}$/i.test(thread) ? thread : null}
      addChannel={addChannel}
      channelSettings={channelSettings}
    />
  );
}
