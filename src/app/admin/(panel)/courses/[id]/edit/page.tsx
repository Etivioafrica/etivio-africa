import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { canAccess } from "@/lib/roles";
import { getCourseCategories } from "@/lib/data/courses-admin";
import { getInstructorOptions } from "../../instructors";
import { CourseWizard } from "../../new/CourseWizard";
import { loadWizardCourse } from "../../wizard-data";
import { featureOn } from "@/lib/data/features";
import Link from "next/link";
import { ListChecks } from "lucide-react";
import { AddQuizButton } from "../QuizButton";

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
  const { admin, db } = await requireAdmin(["courses", "content"]);
  const [loaded, instructors, categories] = await Promise.all([loadWizardCourse(id), getInstructorOptions(db), getCourseCategories()]);
  if (!loaded) notFound();
  const { course, initial, students } = loaded;
  // Keep the current instructor selectable even if they're no longer a tutor.
  const options = instructors.some((i) => i.id === course.instructor_id) ? instructors : [{ id: course.instructor_id, label: course.instructor?.full_name || "Current instructor" }, ...instructors];

  const [{ data: modules }, { data: quizzes }] = await Promise.all([
    db.from("course_modules").select("id, title").eq("course_id", course.id).order("position"),
    db.from("course_quizzes").select("id, module_id, title").eq("course_id", course.id),
  ]);
  const quizBy = new Map((quizzes ?? []).map((q) => [q.module_id, q]));

  return (
    <>
      <CourseWizard ai={await featureOn("ai_course_tools")} key={course.id} instructors={options} categories={categories} defaultInstructor={canAccess(admin.roles, "courses") ? admin.id : ""} edit={{ courseId: course.id, status: course.status, students }} initial={initial} />
      {/* Quizzes sit at the end of each saved module. New modules show up here once the course is saved. */}
      {!!modules?.length && (
        <section className="et-card">
          <div className="et-card-head">
            <h2>
              <ListChecks size={15} /> Module quizzes
            </h2>
          </div>
          <div style={{ padding: "8px 0" }}>
            {modules.map((m) => {
              const q = quizBy.get(m.id);
              return (
                <div key={m.id} style={{ padding: "6px 8px" }}>
                  <b style={{ display: "block", padding: "0 12px 4px", fontSize: 13 }}>{m.title}</b>
                  {q ? (
                    <Link href={`/admin/courses/${course.id}/quizzes/${q.id}`} className="et-quiz-add" style={{ justifyContent: "flex-start" }}>
                      <ListChecks size={14} /> Edit {q.title}
                    </Link>
                  ) : (
                    <AddQuizButton moduleId={m.id} courseId={course.id} />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
