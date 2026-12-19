import { Suspense } from "react";
import { JsonLd, breadcrumbs, course as seoCourse } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CourseView } from "@/components/market/CourseView";
import { getCourseDetails } from "@/lib/data/learn";
import { itemMeta } from "@/lib/data/marketplace";
import Link from "next/link";
import { CheckCircle2, Hammer, MessageCircleQuestion } from "lucide-react";
import { projectsFor, questionsFor } from "@/lib/data/loop";
import { publicOutcomes } from "@/lib/data/course-outcomes";
import { OutcomeGrid } from "@/components/outcomes/OutcomeGrid";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const meta = await itemMeta("course", slug);
  if (!meta) return { title: "Course not found | Etivio", robots: { index: false } };
  const description = meta.summary || `Learn ${meta.title} on Etivio, with a certificate when you finish.`;
  return {
    title: `${meta.title} | Etivio`,
    description,
    alternates: { canonical: `/courses/${slug}` },
    openGraph: { type: "website", siteName: "Etivio", title: meta.title, description, images: meta.cover ? [meta.cover] : undefined },
    twitter: { card: meta.cover ? "summary_large_image" : "summary", title: meta.title, description },
  };
}

// Public course page: anyone can see it, so shared links and search engines land on the real course.
export default function PublicCourse({ params }: Props) {
  return (
    <Suspense fallback={<div className="et-skel" style={{ height: 640 }} />}>
      <Course params={params} />
    </Suspense>
  );
}

async function Course({ params }: Props) {
  const data = await getCourseDetails((await params).slug);
  if (!data) notFound();
  await connection();
  const { course: c, instructor, stats } = data;
  const skills = c.skills ?? [];
  const [questions, projects, work] = await Promise.all([questionsFor({ category: c.category, title: c.title, skills }), projectsFor({ id: c.id, skills }), publicOutcomes(c.id)]);
  return (
    <>
      <JsonLd
        data={[
          seoCourse({ ...c, instructor: instructor.name, seconds: stats.seconds, rating: stats.rating, reviews: stats.reviews }),
          breadcrumbs([
            { name: "Explore", path: "/explore" },
            { name: "Courses", path: "/explore?type=course" },
            { name: c.title, path: `/courses/${c.slug}` },
          ]),
        ]}
      />
      <CourseView data={data} related={
          <>
            {work.length > 0 && (
              <section className="et-ud-section">
                <h2>What students built</h2>
                <OutcomeGrid items={work} />
              </section>
            )}
            <Related questions={questions} projects={projects} />
          </>
        } />
    </>
  );
}

// The learning loop on a course: questions people ask about the subject on Highway, and open projects that use it.
function Related({ questions, projects }: { questions: Awaited<ReturnType<typeof questionsFor>>; projects: Awaited<ReturnType<typeof projectsFor>> }) {
  if (!questions.length && !projects.length) return null;
  return (
    <section className="et-ud-section et-loop">
      <h2>Put it to use</h2>
      {questions.length > 0 && (
        <>
          <h3>
            <MessageCircleQuestion size={15} /> Questions on Highway
          </h3>
          <ul className="et-loop-rows">
            {questions.map((q) => (
              <li key={q.id}>
                <Link href={`/highway/${q.id}`}>
                  <span>{q.body.length > 140 ? `${q.body.slice(0, 138).trimEnd()}...` : q.body}</span>
                  <small>{q.answered ? <><CheckCircle2 size={12} /> Answered</> : `${q.comments} ${q.comments === 1 ? "answer" : "answers"}`}</small>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {projects.length > 0 && (
        <>
          <h3>
            <Hammer size={15} /> Open projects that use this
          </h3>
          <ul className="et-loop-rows">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/highway/teams/${p.id}`}>
                  <span>{p.title}</span>
                  <small>{p.members}/{p.max} people</small>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
