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

export const metadata = { title: "Start a team" };

export default async function NewTeam() {
  const user = await getCurrentUser();
  if (!(await campusOn())) redirect("/learn");
  // Courses this person is enrolled in, so the team can be linked to one.
  const db = createAdminClient();
  const { data: rows } = await db.from("enrollments").select("course_id").eq("user_id", user.id).or(activeAccess());
  const ids = (rows ?? []).map((r) => r.course_id);
  const { data: courses } = ids.length ? await db.from("courses").select("id, title").in("id", ids).order("title") : { data: [] as { id: string; title: string }[] };
  return (
    <div className="et-page">
      <Link href="/highway/teams" className="et-back">
        <ArrowLeft size={14} />
        Teams
      </Link>
      <PageHead title="Start a team" sub="Say what you want to build or study. Other learners can ask to join, and you choose who comes in." />
      <NewTeamForm courses={courses ?? []} />
    </div>
  );
}
