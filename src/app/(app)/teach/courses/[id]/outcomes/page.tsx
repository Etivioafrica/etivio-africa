import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { getCourseForEditing } from "@/lib/data/teach";
import { courseOutcomesForCoach, courseStudents } from "@/lib/data/course-outcomes";
import { OutcomeGrid } from "@/components/outcomes/OutcomeGrid";
import { deleteOutcome } from "@/app/(app)/teach/courses/outcomes-actions";
import { OutcomeForm } from "./OutcomeForm";

export const metadata = { title: "Student work" };

const CONSENT = { pending: "Waiting for the student", given: "Showing", declined: "Student said no" } as const;

export default async function CourseOutcomesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getCourseForEditing(id);
  if (!data) notFound();
  const { course } = data;
  const [items, students] = await Promise.all([courseOutcomesForCoach(course.id), courseStudents(course.id)]);

  return (
    <div className="et-page">
      <Link href={`/teach/courses/${course.id}`} className="et-back">
        <ArrowLeft size={14} />
        {course.title}
      </Link>
      <div className="et-page-head">
        <div>
          <h1>Student work</h1>
          <p>Show what students made on this course. It appears on the course page and your profile. A credited student says yes before it goes up.</p>
        </div>
      </div>

      <div className="et-oc-layout">
        <section className="et-card">
          <h2 className="et-oc-h">Add work</h2>
          <OutcomeForm courseId={course.id} students={students} />
        </section>
        <section>
          <h2 className="et-oc-h">On this course ({items.length})</h2>
          {items.length ? (
            <OutcomeGrid
              items={items}
              actions={(o) => (
                <div className="et-oc-actions">
                  <span className={`et-oc-state ${o.hidden ? "hidden" : o.consent}`}>{o.hidden ? "Held for review" : CONSENT[o.consent]}</span>
                  <form action={deleteOutcome}>
                    <input type="hidden" name="course_id" value={course.id} />
                    <input type="hidden" name="outcome_id" value={o.id} />
                    <button type="submit" className="et-btn et-btn-ghost et-btn-sm">
                      <Trash2 size={14} />
                      Remove
                    </button>
                  </form>
                </div>
              )}
            />
          ) : (
            <p className="et-muted">Nothing yet. Add a project, a video, a link or a testimonial from a student.</p>
          )}
        </section>
      </div>
    </div>
  );
}
