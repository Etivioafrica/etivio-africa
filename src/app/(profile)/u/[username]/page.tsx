import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarDays, Heart, MessageCircle, Repeat2, UserPlus } from "lucide-react";
import { Cover, Progress } from "@/components/dash/ui";
import { ProfileHero } from "@/components/dash/ProfileView";
import { getPublicProfile, type PublicCourse } from "@/lib/data/public-profile";
import Link from "next/link";
import { contributionsOf } from "@/lib/data/loop";
import { coachOutcomes } from "@/lib/data/course-outcomes";
import { OutcomeGrid } from "@/components/outcomes/OutcomeGrid";
import { formatDate } from "@/lib/format";
import { campusFeed, followCounts, peopleToFollow, viewerFollows, type CampusPost } from "@/lib/data/campus";
import { createClient } from "@/lib/supabase/server";
import { sessionUser } from "@/lib/supabase/session";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { Avatar } from "@/components/dash/Avatar";
import { FollowButton } from "@/app/(app)/highway/FollowButton";
import { ProfileFeed, ShareProfile } from "./ProfileFeed";
import { myTeams } from "@/lib/data/campus-teams";
import { eventsForUser } from "@/lib/data/events";
import { CampusText } from "@/app/(app)/highway/PostCard";
import "@/app/(app)/highway/campus.css";
import { normalizeUsername } from "@/lib/username";
import { ReportButton } from "@/components/moderation/ReportButton";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string }> };

// Logged-out visitors: a viewer that matches nobody, so hidden posts stay hidden.
const NOBODY = { id: "00000000-0000-0000-0000-000000000000", staff: false };
const STAGES: Record<string, string> = { idea: "Idea", planning: "Planning", building: "Building", launched: "Launched" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getPublicProfile(normalizeUsername(decodeURIComponent((await params).username)));
  if (!data) return { title: "Profile not found | Etivio", robots: { index: false } };
  const { profile: p } = data;
  const title = `${p.name} (@${p.username}) | Etivio`;
  const description = p.headline || p.bio?.slice(0, 160) || `${p.name} learns on Etivio.`;
  // The preview image comes from ./opengraph-image.tsx.
  return { title, description, openGraph: { title, description } };
}

export default function PublicProfilePage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<div className="et-skel" style={{ height: 320 }} />}>
      <PublicProfileContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PublicProfileContent({ params, searchParams }: Props) {
  const username = normalizeUsername(decodeURIComponent((await params).username));
  const data = await getPublicProfile(username);
  if (!data) notFound();
  const { profile, teaching } = data;
  // Signed-in visitors get the real post cards (like, repost, reply) and a Follow button.
  const session = await sessionUser(await createClient());
  const me = session ? await getCurrentUser() : null;
  const viewer = me ? { id: me.id, staff: isStaff(me.roles), name: me.name || me.email, avatar: me.avatarUrl } : null;
  const self = me?.id === profile.id;
  const [feed, teams, events, sp, follows, myFollows, people, contrib, work] = await Promise.all([
    campusFeed(viewer ?? NOBODY, { authorId: profile.id }),
    myTeams(profile.id),
    eventsForUser(profile.id),
    searchParams,
    followCounts(profile.id),
    me && !self ? viewerFollows(me.id) : Promise.resolve(new Set<string>()),
    me ? peopleToFollow(me.id, 4) : Promise.resolve([]),
    contributionsOf(profile.id),
    teaching.length ? coachOutcomes(profile.id) : Promise.resolve([]),
  ]);
  const contribCount = contrib.accepted.length + contrib.projects.length;
  const posts = feed.posts.filter((p) => !p.repostOf);
  const reposts = feed.posts.filter((p) => p.repostOf);
  const projects = teams.filter((t) => t.mine?.status === "active" && !t.hidden);
  const first = profile.name.split(" ")[0];

  // Learning stats and the activity grid stay private (shown on your own /profile only).
  const tabs = [
    { id: "posts", label: "Posts", n: posts.length },
    { id: "reposts", label: "Reposts", n: reposts.length },
    { id: "projects", label: "Projects", n: projects.length },
    { id: "events", label: "Events", n: events.length },
    ...(teaching.length ? [{ id: "courses", label: "Courses", n: teaching.length }] : []),
    ...(work.length ? [{ id: "work", label: "Student work", n: work.length }] : []),
    ...(contribCount ? [{ id: "contributions", label: "Contributions", n: contribCount }] : []),
    ...(data.certificates.length ? [{ id: "certificates", label: "Certificates", n: data.certificates.length }] : []),
  ];
  const tab = tabs.some((t) => t.id === sp.tab) ? sp.tab! : "posts";

  return (
    <>
      <div className={viewer ? "et-cps-layout" : undefined}>
      <div className={`et-pub-col${self ? " is-self" : ""}`}>
      <ProfileHero
        profile={profile}
        follows={follows}
        actions={
          self ? (
            <>
              <ShareProfile username={profile.username} />
              <Link href="/settings" className="et-btn et-btn-ghost">Edit profile</Link>
            </>
          ) : me ? (
            <FollowButton userId={profile.id} following={myFollows.has(profile.id)} small={false} />
          ) : (
            <Link href="/signup" className="et-btn et-btn-primary">Follow</Link>
          )
        }
      />

      <nav className="et-pub-tabs">
          {tabs.map((t) => (
            <Link key={t.id} href={t.id === "posts" ? "?" : `?tab=${t.id}`} scroll={false} className={tab === t.id ? "is-on" : undefined}>
              {t.label} <small>{t.n}</small>
            </Link>
          ))}
        </nav>
      <section className="et-card et-pub-body">

        {tab === "posts" && (posts.length ? (viewer ? <ProfileFeed posts={posts} viewer={viewer} /> : <PostList posts={posts} />) : <p className="et-empty">{first} hasn&apos;t posted on Highway yet.</p>)}
        {tab === "reposts" && (reposts.length ? (viewer ? <ProfileFeed posts={reposts} viewer={viewer} /> : <PostList posts={reposts.map((p) => p.repostOf!)} />) : <p className="et-empty">No reposts yet.</p>)}
        {tab === "projects" &&
          (projects.length ? (
            <ul className="et-pub-list">
              {projects.map((t) => (
                <li key={t.id}>
                  <Link href={`/highway/teams/${t.id}`} className="et-pub-item">
                    <span className="et-pub-item-top">
                      <b>{t.title}</b>
                      <span className={`et-cps-stage is-${t.stage}`}>{STAGES[t.stage] ?? "Idea"}</span>
                    </span>
                    {t.goal && <small>{t.goal}</small>}
                    <small className="et-muted">
                      {t.mine?.role === "owner" ? "Started it" : "Member"} · {t.members} {t.members === 1 ? "member" : "members"}
                      {t.openRoles > 0 && ` · ${t.openRoles} open ${t.openRoles === 1 ? "role" : "roles"}`}
                    </small>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="et-empty">{first} isn&apos;t on any projects yet.</p>
          ))}
        {tab === "events" &&
          (events.length ? (
            <ul className="et-pub-list">
              {events.map((e) => (
                <li key={e.id}>
                  <Link href={`/events/${e.id}`} className="et-pub-item">
                    <span className="et-pub-item-top">
                      <CalendarDays size={15} />
                      <b>{e.title}</b>
                    </span>
                    <small className="et-muted">
                      {formatDate(e.startsAt)} · {e.mode === "online" ? "Online" : [e.city, e.country].filter(Boolean).join(", ") || "In person"} · {e.going} going
                    </small>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="et-empty">No events yet.</p>
          ))}
        {tab === "courses" && <CourseGrid courses={teaching} />}
        {tab === "work" && <OutcomeGrid items={work} showCourse />}
        {tab === "contributions" && (
          <ul className="et-pub-list">
            {contrib.projects.map((p) => (
              <li key={`p-${p.id}`}>
                <Link href={`/highway/teams/${p.id}`} className="et-pub-item">
                  <span className="et-pub-item-top">
                    <b>{p.title}</b>
                    <span className="et-cps-stage is-launched">Published project</span>
                  </span>
                  <small className="et-muted">
                    {p.role === "owner" ? "Started and led it" : p.contribution || "Contributor"}
                    {p.at ? ` · ${formatDate(p.at)}` : ""}
                  </small>
                </Link>
              </li>
            ))}
            {contrib.accepted.map((a) => (
              <li key={`a-${a.postId}`}>
                <Link href={`/highway/${a.postId}`} className="et-pub-item">
                  <span className="et-pub-item-top">
                    <b>{a.question || "Highway question"}</b>
                    <span className="et-cps-stage is-building">Accepted answer</span>
                  </span>
                  {a.at && <small className="et-muted">Answered {formatDate(a.at)}</small>}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {tab === "certificates" && (
          <ul className="et-feed">
            {data.certificates.map((c) => (
              <li key={c.code}>
                <BadgeCheck size={16} style={{ color: "#16a34a", flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ color: "var(--a-fg)" }}>{c.courseTitle}</b>
                  <br />
                  <small className="et-muted">
                    Issued by Etivio {formatDate(c.issuedAt)} · Finished every lesson and quiz · ID {c.code}
                  </small>
                </span>
                <Link href={`/certificate/${c.code}`} className="et-btn et-btn-ghost et-btn-sm">
                  View
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!self && (
        <p className="et-report-foot">
          <ReportButton type="profile" id={profile.id} label="Report this profile" />
        </p>
      )}
      </div>
      {viewer && people.length > 0 && (
        <aside className="et-cps-side">
          <section className="et-card et-card-pad">
            <h2 className="et-cps-side-title">
              <UserPlus size={15} /> People to follow
            </h2>
            <ul className="et-cps-people">
              {people.filter((p) => p.id !== profile.id).map((p) => (
                <li key={p.id}>
                  <Link href={p.username ? `/u/${p.username}` : "#"} className="et-cps-person">
                    <Avatar src={p.avatar} initial={(p.name || "E").charAt(0).toUpperCase()} seed={p.name} className="et-cps-face is-sm" />
                    <span>
                      <b>{p.name}</b>
                      <small>{p.headline || (p.username ? `@${p.username}` : "On Highway")}</small>
                    </span>
                  </Link>
                  <FollowButton userId={p.id} following={false} />
                </li>
              ))}
            </ul>
          </section>
        </aside>
      )}
      </div>
    </>
  );
}

function PostList({ posts }: { posts: CampusPost[] }) {
  return (
    <ul className="et-pub-list">
      {posts.map((p) => (
        <li key={p.id}>
          <Link href={`/highway/${p.id}`} className="et-pub-item et-pub-post">
            <Avatar src={p.author.avatar} initial={(p.author.name || "E").charAt(0).toUpperCase()} seed={p.author.name} className="et-cps-face" />
            <span className="et-pub-post-body">
            <span className="et-pub-post-head">
              <b>{p.author.name}</b>
              <span className="et-muted">
                {p.author.username && <>@{p.author.username} · </>}
                {formatDate(p.createdAt)}
              </span>
            </span>
            {p.body && <CampusText text={p.body} clamp={280} />}
            {p.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.imageUrl} alt="" className="et-pub-img" loading="lazy" />
            )}
            <span className="et-pub-stats">
              <span><Heart size={14} /> {p.likes}</span>
              <span><MessageCircle size={14} /> {p.comments}</span>
              <span><Repeat2 size={14} /> {p.reposts}</span>
            </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CourseGrid({ courses }: { courses: PublicCourse[] }) {
  return (
    <div className="et-pf-courses">
      {courses.map((c) => (
        <div key={c.id} className="et-pf-course">
          <Cover url={c.coverUrl} level={c.level} />
          {c.title}
          {c.progress !== undefined && <Progress value={c.progress} />}
        </div>
      ))}
    </div>
  );
}
