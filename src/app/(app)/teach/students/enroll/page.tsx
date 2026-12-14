import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { canTeach } from "@/lib/roles";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatMoney } from "@/lib/format";
import { EnrollmentForm } from "@/app/admin/(panel)/courses/enrollment/EnrollmentForm";
import { tutorCheckEnrolment, tutorEnrolStudents, tutorFindByEmail, tutorFindStudents } from "./actions";

export const metadata = { title: "Enroll students" };

export default function TutorEnrollPage() {
  return (
    <div className="et-page">
      <Link href="/teach/students" className="et-back">
        <ArrowLeft size={15} /> Students
      </Link>
      <div className="et-page-head">
        <div>
          <h1>Enroll students</h1>
          <p>Give students you taught offline access to one of your courses. No payment is recorded.</p>
        </div>
      </div>
      <Suspense fallback={<div className="et-skel" style={{ height: 520 }} />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const user = await getCurrentUser();
  if (!canTeach(user.roles)) redirect("/teach");
  const { data } = await createAdminClient().from("courses").select("id, title, price_minor, currency, status").eq("instructor_id", user.id).neq("status", "archived").order("title");
  const courses = (data ?? []).map((c) => ({ id: c.id, title: c.title, price: c.price_minor ? formatMoney(c.price_minor, c.currency) : "Free", draft: c.status !== "published" }));
  if (!courses.length) return <p className="et-muted">Once you have a course, you can enroll students in it here.</p>;
  return <EnrollmentForm tutor courses={courses} actions={{ find: tutorFindStudents, findByEmail: tutorFindByEmail, check: tutorCheckEnrolment, enrol: tutorEnrolStudents }} />;
}
