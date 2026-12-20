import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { confirmStudentToken } from "@/lib/data/workspaces";
import "@/app/(app)/highway/teams/teams.css";

export const metadata = { title: "Confirm student" };

type Props = { params: Promise<{ token: string }> };

export default function StudentConfirmPage(props: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 200 }} />}>
        <Confirm {...props} />
      </Suspense>
    </div>
  );
}

// Opening the link from the school email, signed in to the account that asked, confirms the Student plan.
async function Confirm({ params }: Props) {
  const [{ token }, user] = await Promise.all([params, getCurrentUser()]);
  const ok = await confirmStudentToken(token, user.id);
  return (
    <section className="et-card et-tm-sec et-tm-invite-card">
      <h1>{ok ? "You're on the Student plan" : "This link doesn't work"}</h1>
      <p>{ok ? "Unlimited projects, up to 50 people in each, free." : "It has expired, was already used, or belongs to another account. Sign in to the account that asked and request a new link from Projects."}</p>
      <Link href="/workspace#plan" className="et-btn et-btn-primary et-btn-sm" style={{ alignSelf: "flex-start" }}>
        Go to Projects
      </Link>
    </section>
  );
}
