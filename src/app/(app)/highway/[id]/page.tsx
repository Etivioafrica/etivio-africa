import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, BookOpen, Hammer } from "lucide-react";
import { coursesFor } from "@/lib/data/loop";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { campusComments, campusOn, campusPost } from "@/lib/data/campus";
import { PostCard } from "../PostCard";
import "../campus.css";

export const metadata = { title: "Highway post" };

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CampusPostPage({ params }: Props) {
  return (
    <div className="et-page et-cps et-cps-single">
      <Link href="/highway" className="et-back">
        <ArrowLeft size={14} />
        Highway
      </Link>
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Post params={params} />
      </Suspense>
    </div>
  );
}

async function Post({ params }: Props) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  if (!(await campusOn())) redirect("/learn");
  if (!UUID.test(id)) notFound();
  const viewer = { id: user.id, staff: isStaff(user.roles), name: user.name || user.email, avatar: user.avatarUrl };
  const post = await campusPost(id, viewer);
  if (!post) notFound();
  const [comments, courses] = await Promise.all([campusComments(id, viewer), post.kind === "question" ? coursesFor({ topics: post.topics, text: post.body ?? "" }) : Promise.resolve([])]);
  return (
    <div className="et-cps-list">
      <PostCard post={post} viewer={viewer} open clamp={0} initialComments={comments} />
      {post.kind === "question" && (
        <section className="et-loop">
          <h2>
            <BookOpen size={15} /> Learn this
          </h2>
          {courses.length ? (
            <ul className="et-loop-list">
              {courses.map((c) => (
                <li key={c.id}>
                  <Link href={`/courses/${c.slug}`}>
                    {c.cover ? <img src={c.cover} alt="" /> : <span className="et-loop-ph">{c.title.charAt(0)}</span>}
                    <span>
                      <b>{c.title}</b>
                      {c.summary && <small>{c.summary}</small>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>
              No course on this yet. <Link href="/learn/explore">Browse courses</Link>
            </p>
          )}
          <Link href={`/highway/teams/new?from=${post.id}`} className="et-loop-cta">
            <Hammer size={14} /> Start a project from this question
          </Link>
        </section>
      )}
    </div>
  );
}
