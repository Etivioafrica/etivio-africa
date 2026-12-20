import type { Team, Workspace } from "@/lib/data/campus-teams";
import { chatMessages, chatReads } from "@/lib/data/project-chat";
import { ProjectChat } from "./ProjectChat";
import "./chat.css";

// The Chat tab: one conversation for everyone in the project.
export async function ChatTab({ team, ws, userId }: { team: Team; ws: Workspace; userId: string }) {
  const [{ messages, more }, reads] = await Promise.all([chatMessages(team.id, userId), chatReads(team.id)]);
  const people = ws.members.map((m) => ({ id: m.userId, name: m.name, username: m.username, avatar: m.avatar }));
  return <ProjectChat teamId={team.id} teamTitle={team.title} viewerId={userId} canManage={team.canManage} initial={messages} more={more} reads={reads} people={people} />;
}
