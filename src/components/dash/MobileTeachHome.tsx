import Link from "next/link";
import { Bell, BookOpen, ChevronRight, Plus, Tag, UserPlus, Wallet } from "lucide-react";
import { Avatar } from "./Avatar";
import { COURSE_STATUS_LABEL } from "@/lib/course-status";

type Course = { id: string; title: string; status: keyof typeof COURSE_STATUS_LABEL; cover_url: string | null; studentCount: number; lessonCount: number };
type Student = { userId: string; courseId: string; name: string; courseTitle: string; progress: number };

// Teach's phone Home (under 860px, in place of the desktop dashboard): the same blue band as Learn's phone Home, with
// the tutor's numbers, quick actions, their courses sliding sideways and the latest enrollments.
export function MobileTeachHome({
  name,
  avatar,
  inbox,
  courses,
  students,
}: {
  name: string;
  avatar: { src: string | null; seed: string };
  inbox: string;
  courses: Course[];
  students: Student[];
}) {
  const totalStudents = courses.reduce((n, c) => n + c.studentCount, 0);
  const published = courses.filter((c) => c.status === "published").length;
  return (
    <div className="et-mhome et-mteach">
      <header className="et-mhome-top">
        <div className="et-mhome-hi">
          <Link href="/me" aria-label="Me">
            <Avatar src={avatar.src} initial={name.charAt(0).toUpperCase()} seed={avatar.seed} className="et-mhome-avatar" />
          </Link>
          <span>
            <b>Hello, {name}</b>
            <small>Your teaching at a glance</small>
          </span>
          <Link href={inbox} className="et-mhome-bell" aria-label="Inbox">
            <Bell size={22} />
          </Link>
        </div>
        <div className="et-mteach-stats">
          <Link href="/teach/students">
            <b>{totalStudents}</b>
            <small>Students</small>
          </Link>
          <Link href="/teach/courses">
            <b>{courses.length}</b>
            <small>Courses</small>
          </Link>
          <Link href="/teach/courses">
            <b>{published}</b>
            <small>Live</small>
          </Link>
        </div>
      </header>

      <section className="et-mhome-sheet">
        <nav className="et-mteach-actions" aria-label="Quick actions">
          <Link href="/teach/courses/new">
            <span>
              <Plus size={20} />
            </span>
            New course
          </Link>
          <Link href="/teach/students/enroll">
            <span>
              <UserPlus size={20} />
            </span>
            Enroll
          </Link>
          <Link href="/teach/coupons">
            <span>
              <Tag size={20} />
            </span>
            Coupons
          </Link>
          <Link href="/teach/earnings">
            <span>
              <Wallet size={20} />
            </span>
            Earnings
          </Link>
        </nav>

        <div className="et-mhome-head">
          <h2>Your courses</h2>
          <Link href="/teach/courses">View all</Link>
        </div>
        <div className="et-mhome-rail">
          {courses.length ? (
            courses.slice(0, 6).map((c) => (
              <Link key={c.id} href={`/teach/courses/${c.id}`} className="et-mhome-card">
                <span className="et-mhome-thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {c.cover_url ? <img src={c.cover_url} alt="" /> : <BookOpen size={24} />}
                </span>
                <span className="et-mhome-text">
                  <b>{c.title}</b>
                  <small>
                    {c.studentCount} {c.studentCount === 1 ? "student" : "students"} · {COURSE_STATUS_LABEL[c.status]}
                  </small>
                </span>
              </Link>
            ))
          ) : (
            <Link href="/teach/courses/new" className="et-mhome-card">
              <span className="et-mhome-thumb">
                <BookOpen size={24} />
              </span>
              <span className="et-mhome-text">
                <b>Create your first course</b>
                <small>Build it on a computer, then manage it from here</small>
              </span>
            </Link>
          )}
        </div>

        <div className="et-mhome-head et-mteach-gap">
          <h2>Recent enrollments</h2>
          <Link href="/teach/students">View all</Link>
        </div>
        {students.length ? (
          <ul className="et-mteach-list">
            {students.slice(0, 6).map((s) => (
              <li key={`${s.userId}:${s.courseId}`}>
                <Link href={`/teach/students/${s.userId}`}>
                  <span>
                    <b>{s.name}</b>
                    <small>{s.courseTitle}</small>
                  </span>
                  <em>{s.progress}%</em>
                  <ChevronRight size={18} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="et-mteach-empty">Students who enroll in your courses show up here.</p>
        )}
      </section>
    </div>
  );
}
