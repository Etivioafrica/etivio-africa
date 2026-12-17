import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarDays, Heart, MessageCircle, Repeat2 } from "lucide-react";
import { Cover, Progress } from "@/components/dash/ui";
import { ProfileHero } from "@/components/dash/ProfileView";
import { Badges } from "@/components/dash/Badges";
import { allBadges } from "@/lib/badges";
import { getPublicProfile, type PublicCourse, type PublicProfile } from "@/lib/data/public-profile";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { campusFeed, type CampusPost } from "@/lib/data/campus";
import { myTeams } from "@/lib/data/campus-teams";
import { eventsForUser } from "@/lib/data/events";
import { CampusText } from "@/app/(app)/highway/PostCard";
import "@/app/(app)/highway/campus.css";
import { normalizeUsername } from "@/lib/username";
import { ReportButton } from "@/components/moderation/ReportButton";
import { earnedMilestones } from "@/lib/data/seller-badges";
import { milestoneAt } from "@/lib/seller-badges";
import { creatorTags } from "@/lib/data/creator-tags";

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
  const [milestones, tags, feed, teams, events, sp] = await Promise.all([
    earnedMilestones(profile.id),
    creatorTags(profile.id),
    campusFeed(NOBODY, { authorId: profile.id }),
    myTeams(profile.id),
    eventsForUser(profile.id),
    searchParams,
  ]);
  const sellerBadges = milestones.map(milestoneAt).filter((m) => !!m);
  const posts = feed.posts.filter((p) => !p.repostOf);
  const reposts = feed.posts.filter((p) => p.repostOf).map((p) => p.repostOf!);
  const projects = teams.filter((t) => t.mine?.status === "active" && !t.hidden);
  const first = profile.name.split(" ")[0];

  // Learning stats and the activity grid stay private (shown on your own /profile only).
  const tabs = [
    { id: "posts", label: "Posts", n: posts.length },
    { id: "reposts", label: "Reposts", n: reposts.length },
    { id: "projects", label: "Projects", n: projects.length },
    { id: "events", label: "Events", n: events.length },
    ...(teaching.length ? [{ id: "courses", label: "Courses", n: teaching.length }] : []),
    ...(data.certificates.length ? [{ id: "certificates", label: "Certificates", n: data.certificates.length }] : []),
  ];
  const tab = tabs.some((t) => t.id === sp.tab) ? sp.tab! : "posts";

  return (
    <>
      <ProfileHero profile={profile} badges={publicBadge(data)} skills={data.skills} tags={tags} />

      {sellerBadges.length > 0 && (
        <section className="et-card">
          <div className="et-card-head">
            <h2>Seller badges</h2>
          </div>
          <div className="et-card-pad et-sb-grid">
            {sellerBadges.map((m) => (
              <div key={m!.at} className="et-sb">
                <b>{m!.name}</b>
                <small>{m!.blurb}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="et-card">
        <nav className="et-pub-tabs">
          {tabs.map((t) => (
            <Link key={t.id} href={t.id === "posts" ? "?" : `?tab=${t.id}`} scroll={false} className={tab === t.id ? "is-on" : undefined}>
              {t.label} <small>{t.n}</small>
            </Link>
          ))}
        </nav>

        {tab === "posts" && (posts.length ? <PostList posts={posts} /> : <p className="et-empty">{first} hasn&apos;t posted on Highway yet.</p>)}
        {tab === "reposts" && (reposts.length ? <PostList posts={reposts} /> : <p className="et-empty">No reposts yet.</p>)}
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
        {tab === "certificates" && (
          <ul className="et-feed">
            {data.certificates.map((c) => (
              <li key={c.code}>
                <BadgeCheck size={16} style={{ color: "#16a34a", flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ color: "var(--a-fg)" }}>{c.courseTitle}</b>
                  <br />
                  <small className="et-muted">
                    Issued {formatDate(c.issuedAt)} · ID {c.code}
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

      <p className="et-report-foot">
        <ReportButton type="profile" id={profile.id} label="Report this profile" />
      </p>
    </>
  );
}

function PostList({ posts }: { posts: CampusPost[] }) {
  return (
    <ul className="et-pub-list">
      {posts.map((p) => (
        <li key={p.id}>
          <Link href={`/highway/${p.id}`} className="et-pub-item">
            <small className="et-muted">
              {p.author.name} · {formatDate(p.createdAt)}
            </small>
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

// Latest badge for visitors; hidden until the learner has earned one.
function publicBadge({ profile, stats, heatmap, latestBadge }: PublicProfile) {
  const earned = allBadges({
    joinedAt: profile.joinedAt,
    lessonsDone: stats.lessonsDone,
    coursesCompleted: stats.completed,
    longestStreak: heatmap.longestStreak,
    teaches: stats.teaching > 0,
  }).filter((b) => b.earned);
  const featured = (latestBadge && earned.find((b) => b.badge.id === latestBadge.id)) || earned[0];
  if (!featured) return undefined;
  return <Badges featured={featured} earnedAt={latestBadge?.id === featured.badge.id ? latestBadge.earnedAt : undefined} earned={earned.length} />;
}
