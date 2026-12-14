import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canTeach } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCourseCategories } from "@/lib/data/courses-admin";
import { CourseWizard } from "@/app/admin/(panel)/courses/new/CourseWizard";
import { loadWizardCourse } from "@/app/admin/(panel)/courses/wizard-data";
import { featureOn } from "@/lib/data/features";

export const metadata = { title: "Edit course" };

type Props = { params: Promise<{ id: string }> };

export default function EditCourse({ params }: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 560 }} />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Props) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!canTeach(user.roles)) redirect("/teach");
  const [loaded, { data: profile }, categories] = await Promise.all([loadWizardCourse(id), createAdminClient().from("profiles").select("full_name, trusted_tutor").eq("id", user.id).maybeSingle(), getCourseCategories()]);
  if (!loaded || loaded.course.instructor_id !== user.id) notFound();
  const { course, initial, students } = loaded;
  const { data: pendingPrice } = course.published_at
    ? await createAdminClient().from("course_price_requests").select("requested_minor").eq("course_id", course.id).eq("status", "pending").maybeSingle()
    : { data: null };
  return (
    <CourseWizard
      ai={await featureOn("ai_course_tools")}
      key={course.id}
      instructors={[{ id: user.id, label: profile?.full_name || "You" }]}
      categories={categories}
      defaultInstructor={user.id}
      edit={{ courseId: course.id, status: course.status, students }}
      tutor={{ canPublish: !!profile?.trusted_tutor || !!course.published_at }}
      priceLock={course.published_at ? { courseId: course.id, priceMinor: course.price_minor, currency: course.currency, pendingMinor: pendingPrice?.requested_minor ?? null } : undefined}
      initial={initial}
    />
  );
}
