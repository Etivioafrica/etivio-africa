import { Suspense } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/data/campus-teams-shared";
import { inviteByToken } from "@/lib/data/workspaces";
import { answerInvite } from "../../actions";
import "@/app/(app)/highway/teams/teams.css";

export const metadata = { title: "Project invite" };

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ full?: string }> };

export default function InvitePage(props: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 240 }} />}>
        <Invite {...props} />
      </Suspense>
    </div>
  );
}

async function Invite({ params, searchParams }: Props) {
  const [{ token }, { full }, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const inv = await inviteByToken(token);
  const forMe = !!inv && (inv.userId === user.id || (!!inv.email && inv.email.toLowerCase() === user.email.toLowerCase()));
  let problem = "";
  if (!inv) problem = "This invite link isn't valid.";
  else if (inv.status === "accepted" && forMe) problem = "You've already accepted this invite.";
  else if (inv.status !== "pending") problem = "This invite is no longer open. Ask for a new one.";
  else if (inv.expired) problem = "This invite has expired. Ask for a new one.";
  else if (!forMe) problem = `This invite was sent to ${inv.email ?? "someone else"}. Sign in with that account to accept it.`;
  else if (full) problem = "The project is full right now. Ask the owner to make room, then try again.";

  return (
    <section className="et-card et-tm-sec et-tm-invite-card">
      {inv && <span className="et-tm-kind">Project invite</span>}
      <h1>{inv ? inv.teamTitle : "Invite not found"}</h1>
      {problem ? (
        <>
          <p>{problem}</p>
          <Link href={inv?.status === "accepted" ? `/workspace/${inv.teamId}` : "/workspace"} className="et-btn et-btn-ghost et-btn-sm" style={{ alignSelf: "flex-start" }}>
            {inv?.status === "accepted" ? "Open the project" : "Go to Projects"}
          </Link>
        </>
      ) : (
        <>
          <p>
            {inv!.invitedByName} invited you to join as {ROLE_LABEL[inv!.role].toLowerCase()}.
          </p>
          <div className="et-tm-actions">
            <form action={answerInvite}>
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="accept" value="1" />
              <button className="et-btn et-btn-primary" type="submit">
                <Check size={15} /> Accept and open
              </button>
            </form>
            <form action={answerInvite}>
              <input type="hidden" name="token" value={token} />
              <button className="et-btn et-btn-ghost" type="submit">
                <X size={15} /> Decline
              </button>
            </form>
          </div>
        </>
      )}
    </section>
  );
}
