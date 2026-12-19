import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHead } from "@/components/dash/ui";
import { getCurrentUser } from "@/lib/auth";
import { activeAccess } from "@/lib/access";
import { campusOn } from "@/lib/data/campus";
import { createAdminClient } from "@/lib/supabase/admin";
import { NewTeamForm } from "./NewTeamForm";
import "../teams.css";

export const metadata = { title: "Start an open project" };

export default async function NewTeam({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const [user, { from }] = await Promise.all([getCurrentUser(), searchParams]);
  if (!(await campusOn())) redirect("/learn");
  // Courses this person is enrolled in, so the team can be linked to one.
  const db = createAdminClient();
  const { data: rows } = await db.from("enrollments").select("course_id").eq("user_id", user.id).or(activeAccess());
  const ids = (rows ?? []).map((r) => r.course_id);
  const { data: courses } = ids.length ? await db.from("courses").select("id, title").in("id", ids).order("title") : { data: [] as { id: string; title: string }[] };
  // "Start a project from this" on a Highway question.
  const { data: post } = from && /^[0-9a-f-]{36}$/i.test(from) ? await db.from("campus_posts").select("id, body").eq("id", from).eq("hidden", false).maybeSingle() : { data: null };
  return (
    <div className="et-page">
      <Link href="/highway/teams" className="et-back">
        <ArrowLeft size={14} />
        Open projects
      </Link>
      <PageHead title="Start an open project" sub="Describe the problem and what you will deliver. Set the terms up front, then people join and build it with you." />
      <NewTeamForm courses={courses ?? []} from={post ? { id: post.id, question: (post.body ?? "").slice(0, 600) } : null} />
    </div>
  );
}
