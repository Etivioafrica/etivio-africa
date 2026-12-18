import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bookmark, CalendarDays, Check, Hammer, Hash, Layers, Search, MessagesSquare, UserPlus, Users, X } from "lucide-react";
import { Avatar } from "@/components/dash/Avatar";
import { getCurrentUser } from "@/lib/auth";
import { featureOn } from "@/lib/data/features";
import { listCommunities } from "@/lib/data/communities";
import { isStaff } from "@/lib/roles";
import { activeProjects, listUpcomingEvents, topCommunities } from "@/lib/data/events";
import { EventDate } from "../events/EventDate";
import { CAMPUS_KINDS, campusFeed, campusOn, campusSidebar, campusTopics, peopleToFollow, type CampusKind, type CampusSort, type FeedQuery } from "@/lib/data/campus";
import { Composer, FeedList, NewPosts, StarterPrompts } from "./CampusFeed";
import { JoinCommunity, OnlineNow } from "./CampusSide";
import { KIND_STYLE } from "./kinds";
import { FollowButton } from "./FollowButton";
import "./campus.css";

export const metadata = { title: "Highway" };

const STAGES: Record<string, string> = { idea: "Idea", planning: "Planning", building: "Building", launched: "Launched" };

type Props = {
  searchParams: Promise<{
    kind?: string;
    sort?: string;
    tag?: string;
    saved?: string;
    q?: string;
    answered?: string;
    topic?: string;
  }>;
};

const SORTS: { value: CampusSort; label: string }[] = [
  { value: "foryou", label: "For you" },
  { value: "hot", label: "Popular" },
  { value: "following", label: "Following" },
  { value: "latest", label: "Latest" },
];

export default function CampusPage({ searchParams }: Props) {
  return (
    <div className="et-page et-cps">
      <Suspense fallback={<div className="et-skel" style={{ height: 620 }} />}>
        <Highway searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Highway({ searchParams }: Props) {
  const [sp, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!(await campusOn())) redirect("/learn");
  const answered = sp.answered === "yes" || sp.answered === "no" ? sp.answered : undefined;
  const topic = sp.topic?.trim().slice(0, 60) || undefined;
  // Answered and topic filters are for questions, so they open the Questions tab.
  const kind = (answered || topic ? "question" : CAMPUS_KINDS.find((k) => k.value === sp.kind)?.value) as CampusKind | undefined;
  const sort = SORTS.find((s) => s.value === sp.sort)?.value ?? "foryou";
  const tag =
    sp.tag
      ?.toLowerCase()
      .replace(/[^a-z0-9_]/g, "")
      .slice(0, 30) || undefined;
  const saved = sp.saved === "1";
  const search = sp.q?.trim().replace(/\s+/g, " ").slice(0, 80) || undefined;
  const query: FeedQuery = { kind, tag, search, sort, saved, answered, topic };
  const viewer = {
    id: user.id,
    staff: isStaff(user.roles),
    name: user.name || user.email,
    avatar: user.avatarUrl,
  };
  const [{ posts, more }, side, communitiesOn, eventsOn, projects, people, topics] = await Promise.all([
    campusFeed(viewer, query),
    campusSidebar(),
    featureOn("communities"),
    featureOn("events"),
    activeProjects(),
    peopleToFollow(user.id),
    campusTopics(),
  ]);
  // Right side, ranked by activity this week: communities, projects, upcoming events.
  const [topGroups, events, groups] = await Promise.all([
    communitiesOn ? topCommunities() : Promise.resolve([]),
    eventsOn ? listUpcomingEvents(user.id, 3) : Promise.resolve([]),
    communitiesOn ? listCommunities(user.id) : Promise.resolve(null),
  ]);
  const joinedIds = new Set((groups?.joined ?? []).map((c) => c.id));

  // Filter links keep the other filters.
  const href = (
    next: Partial<{
      kind: string;
      sort: string;
      tag: string;
      saved: string;
      q: string;
      answered: string;
      topic: string;
    }>,
  ) => {
    const p = new URLSearchParams();
    const merged = {
      kind: kind ?? "",
      sort: sort === "foryou" ? "" : sort,
      tag: tag ?? "",
      saved: saved ? "1" : "",
      q: search ?? "",
      answered: answered ?? "",
      topic: topic ?? "",
      ...next,
    };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const qs = p.toString();
    return qs ? `/highway?${qs}` : "/highway";
  };

  return (
    <>
      <div className="et-page-head et-cps-head">
        <h1>Highway</h1>
        <div className="et-cps-members">
          <span className="et-cps-faces">
            {side.faces.map((f, i) => (
              <Avatar key={i} src={f.avatar} initial={(f.name || "E").charAt(0).toUpperCase()} seed={f.name} className="et-cps-face is-xs" />
            ))}
          </span>
          <small>
            <Users size={13} /> {side.members.toLocaleString()} learners
          </small>
          <OnlineNow viewerId={user.id} />
        </div>
      </div>

      {!saved && (
        <nav className="et-cps-sorts" aria-label="Feed">
          {SORTS.map((x) => (
            <Link key={x.value} href={href({ sort: x.value === "foryou" ? "" : x.value, saved: "" })} className={sort === x.value ? "is-on" : ""}>
              {x.label}
            </Link>
          ))}
        </nav>
      )}
      <div className="et-cps-top">
        <div className="et-cps-bar">
          <nav className="et-cps-tabs" aria-label="Post type">
            <Link href={href({ kind: "", saved: "", answered: "", topic: "" })} className={!kind && !saved ? "is-on" : ""}>
              <Layers size={15} /> All
            </Link>
            {CAMPUS_KINDS.map((k) => {
              const Icon = KIND_STYLE[k.value].icon;
              return (
                <Link key={k.value} href={href({ kind: k.value, saved: "", answered: "", topic: "" })} className={kind === k.value ? "is-on" : ""}>
                  <Icon size={15} /> {k.plural}
                </Link>
              );
            })}
          </nav>
          <Link href={href({ kind: "", saved: saved ? "" : "1", tag: "", sort: "" })} className={`et-cps-savedlink${saved ? " is-on" : ""}`} aria-label="Saved posts" title="Saved posts">
            <Bookmark size={15} />
          </Link>
        </div>
        <form action="/highway" role="search" className="et-cps-search">
          {kind && <input type="hidden" name="kind" value={kind} />}
          {sort !== "foryou" && <input type="hidden" name="sort" value={sort} />}
          {tag && <input type="hidden" name="tag" value={tag} />}
          {answered && <input type="hidden" name="answered" value={answered} />}
          {topic && <input type="hidden" name="topic" value={topic} />}
          <Search size={16} />
          <input type="search" name="q" defaultValue={search ?? ""} placeholder="Search Highway" aria-label="Search Highway" maxLength={80} />
        </form>
      </div>

      <div className="et-cps-layout">
        <div className="et-cps-feed">
          {search && (
            <Link href={href({ q: "" })} className="et-cps-tagchip">
              <Search size={13} />
              {search}
              <X size={13} />
            </Link>
          )}
          {tag && (
            <Link href={href({ tag: "" })} className="et-cps-tagchip">
              <Hash size={13} />
              {tag}
              <X size={13} />
            </Link>
          )}
          {kind === "question" && !saved && (
            <nav className="et-cps-qfilter" aria-label="Questions">
              <Link href={href({ answered: "" })} className={!answered ? "is-on" : ""}>
                All questions
              </Link>
              <Link href={href({ answered: "no" })} className={answered === "no" ? "is-on" : ""}>
                Unanswered
              </Link>
              <Link href={href({ answered: "yes" })} className={answered === "yes" ? "is-on" : ""}>
                Answered
              </Link>
              {topic && (
                <Link href={href({ topic: "" })} className="et-cps-tagchip">
                  {topic}
                  <X size={13} />
                </Link>
              )}
            </nav>
          )}
          {!saved && <Composer viewer={viewer} topics={topics} />}
          <NewPosts viewerId={user.id} />
          <FeedList
            key={JSON.stringify(query)}
            initial={posts}
            more={more}
            viewer={viewer}
            query={query}
            empty={
              <div className="et-cps-empty">
                <span>{saved ? <Bookmark size={22} /> : <MessagesSquare size={22} />}</span>
                <b>
                  {saved
                    ? "No saved posts yet"
                    : search
                      ? `Nothing matches "${search}"`
                      : tag
                        ? `No posts with #${tag} yet`
                        : kind
                          ? `No ${CAMPUS_KINDS.find((k) => k.value === kind)?.plural.toLowerCase()} yet`
                          : "Say hello to Highway"}
                </b>
                <p>{saved ? "Tap the bookmark on any post to keep it here." : search ? "Try fewer or different words." : "Every learner on Etivio sees what you post here. Start the conversation."}</p>
                {!saved && !search && <StarterPrompts />}
              </div>
            }
          />
        </div>

        <aside className="et-cps-side">
          {people.length > 0 && (
            <section className="et-card et-card-pad">
              <h2 className="et-cps-side-title">
                <UserPlus size={15} /> People to follow
              </h2>
              <ul className="et-cps-people">
                {people.map((p) => (
                  <li key={p.id}>
                    <Link href={p.username ? `/u/${p.username}` : "#"} className="et-cps-person">
                      <Avatar src={p.avatar} initial={(p.name || "E").charAt(0).toUpperCase()} seed={p.name} className="et-cps-face is-sm" />
                      <span>
                        <b>
                          {p.name}
                        </b>
                        <small>{p.headline || (p.username ? `@${p.username}` : "On Highway")}</small>
                      </span>
                    </Link>
                    <FollowButton userId={p.id} following={false} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="et-card et-card-pad">
            <h2 className="et-cps-side-title">
              <Hash size={15} /> Trending hashtags
            </h2>
            {side.trending.length === 0 ? (
              <p className="et-cps-side-empty">No tags yet. Add a #tag to your post and it shows up here.</p>
            ) : (
              <div className="et-cps-chips">
                {side.trending.map((t) => (
                  <Link key={t.tag} href={`/highway?tag=${t.tag}`} className={`et-cps-chip${tag === t.tag ? " is-on" : ""}`}>
                    #{t.tag} <small>{t.posts}</small>
                  </Link>
                ))}
              </div>
            )}
          </section>
          {topGroups.length > 0 && (
            <section className="et-card et-card-pad">
              <h2 className="et-cps-side-title">
                <Users size={15} /> Top communities
              </h2>
              <ul className="et-cps-groups">
                {topGroups.map((c) => (
                  <li key={c.id}>
                    <Link href={`/communities/${c.slug}`} className="et-cps-group">
                      {c.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.coverUrl} alt="" />
                      ) : (
                        <span className="et-cps-group-mark">{c.name.charAt(0).toUpperCase()}</span>
                      )}
                      <span>
                        <b>{c.name}</b>
                        <small>
                          {c.members.toLocaleString()} {c.members === 1 ? "member" : "members"} · {c.activity} new this week
                        </small>
                      </span>
                    </Link>
                    {joinedIds.has(c.id) ? (
                      <span className="et-cps-joined">
                        <Check size={13} /> Joined
                      </span>
                    ) : (
                      c.joinMode === "open" && <JoinCommunity slug={c.slug} />
                    )}
                  </li>
                ))}
              </ul>
              <Link href="/communities" className="et-cps-side-more">
                See all communities
              </Link>
            </section>
          )}
          <section className="et-card et-card-pad">
            <h2 className="et-cps-side-title">
              <Hammer size={15} /> Active projects
            </h2>
            {projects.length ? (
              <ul className="et-cps-projects">
                {projects.map((t) => (
                  <li key={t.id}>
                    <Link href={`/highway/teams/${t.id}`}>
                      <span className="et-cps-project-top">
                        <b>{t.title}</b>
                        <span className={`et-cps-stage is-${t.stage}`}>{STAGES[t.stage] ?? "Idea"}</span>
                      </span>
                      <small>
                        {t.members} {t.members === 1 ? "member" : "members"}
                        {t.kind === "study" ? " · Study group" : ""}
                        {t.openRoles > 0 ? ` · ${t.openRoles} open ${t.openRoles === 1 ? "role" : "roles"}` : ""}
                      </small>
                      {t.lookingFor && <small className="et-cps-looking">Looking for: {t.lookingFor}</small>}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="et-cps-side-empty">No active projects this week. Start one and find people to build with.</p>
            )}
            <Link href="/highway/teams" className="et-cps-side-more">
              {projects.length ? "See all projects" : "Start a project"}
            </Link>
          </section>
          {eventsOn && (
            <section className="et-card et-card-pad">
              <h2 className="et-cps-side-title">
                <CalendarDays size={15} /> Upcoming events
              </h2>
              {events.length ? (
                <ul className="et-cps-events">
                  {events.map((e) => (
                    <li key={e.id}>
                      <EventDate at={e.startsAt} />
                      <Link href={`/events/${e.id}`}>
                        <b>{e.title}</b>
                        <small>
                          {e.mode === "online" ? "Online" : e.city || "In person"} · {e.going} going
                        </small>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="et-cps-side-empty">No events coming up yet.</p>
              )}
              <Link href="/events" className="et-cps-side-more">
                See all events
              </Link>
            </section>
          )}
          <p className="et-cps-rules-line">Be kind, stay on learning and work, keep it clean. Posts that break the rules are removed.</p>
        </aside>
      </div>
    </>
  );
}
