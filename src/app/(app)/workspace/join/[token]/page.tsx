import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { joinWithLink } from "../../actions";
import "@/app/(app)/highway/teams/teams.css";

export const metadata = { title: "Join a project" };

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ full?: string }> };

export default function JoinPage(props: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 240 }} />}>
        <Join {...props} />
      </Suspense>
    </div>
  );
}

async function Join({ params, searchParams }: Props) {
  const [{ token }, { full }, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const valid = /^[A-Za-z0-9_-]{20,64}$/.test(token);
  const db = createAdminClient();
  const { data: team } = valid ? await db.from("campus_teams").select("id, title, goal, invite_link_on, status").eq("invite_token", token).maybeSingle() : { data: null };
  const open = !!team && team.invite_link_on && ["open", "closed"].includes(team.status);
  const { data: mine } = open ? await db.from("campus_team_members").select("status").eq("team_id", team!.id).eq("user_id", user.id).maybeSingle() : { data: null };

  return (
    <section className="et-card et-tm-sec et-tm-invite-card">
      <span className="et-tm-kind">Project invite link</span>
      <h1>{open ? team!.title : "This link doesn't work"}</h1>
      {!open ? (
        <>
          <p>The link was turned off or replaced. Ask the person who shared it for a new one.</p>
          <Link href="/workspace" className="et-btn et-btn-ghost et-btn-sm" style={{ alignSelf: "flex-start" }}>
            Go to Projects
          </Link>
        </>
      ) : mine?.status === "active" ? (
        <Link href={`/workspace/${team!.id}`} className="et-btn et-btn-primary" style={{ alignSelf: "flex-start" }}>
          You&apos;re in. Open the project
        </Link>
      ) : (
        <>
          <p>{team!.goal.length > 280 ? `${team!.goal.slice(0, 278).trimEnd()}…` : team!.goal}</p>
          {full && <p>The project is full right now. Ask the owner to make room, then try again.</p>}
          <form action={joinWithLink}>
            <input type="hidden" name="token" value={token} />
            <button className="et-btn et-btn-primary" type="submit">
              Join the project
            </button>
          </form>
        </>
      )}
    </section>
  );
}
