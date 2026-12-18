import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, Check, Search, Users, X } from "lucide-react";
import { Avatar } from "@/components/dash/Avatar";
import { CopyLink } from "@/components/dash/CopyLink";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORIES, JOIN_LABEL, communityFeed, communityMembers, getCommunity, isCategory, pendingRequests } from "@/lib/data/communities";
import { decideRequest, leaveCommunity, toggleMute } from "../actions";
import { Composer, Feed, JoinBox, RulesEditor, TopicsEditor } from "./CommunityClient";
import { ReportButton } from "@/components/moderation/ReportButton";

export const metadata = { title: "Community" };

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ invite?: string; type?: string; topic?: string; sort?: string; q?: string }> };

export default function CommunityPage({ params, searchParams }: Props) {
  return (
    <div className="et-page">
      <Suspense fallback={<div className="et-skel" style={{ height: 520 }} />}>
        <Community params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Community({ params, searchParams }: Props) {
  const [{ slug }, { invite, type, topic: rawTopic, sort, q: rawQ }, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const c = await getCommunity(slug, user.id, user.roles);
  if (!c) notFound();
  // Invite-only spaces stay hidden from people without the link.
  if (c.joinMode === "invite" && !c.isMember && invite !== c.invite_code) notFound();
  const category = isCategory(type) ? type : undefined;
  const topic = c.topics.includes(rawTopic ?? "") ? rawTopic : undefined;
  const top = sort === "top";
  const q = (rawQ ?? "").trim().slice(0, 60) || undefined;
  const isOwner = c.mine?.role === "owner" || user.roles.includes("super_admin");
  const [feed, requests, members] = await Promise.all([
    c.isMember ? communityFeed(c.id, user.id, c.canModerate, { category, topic, q, top }) : Promise.resolve({ posts: [], hasMore: false }),
    c.canModerate ? pendingRequests(c.id) : Promise.resolve([]),
    c.isMember ? communityMembers(c.id, 60) : Promise.resolve([]),
  ]);
  const staffRoles = members.filter((m) => m.role !== "member");
  const recent = members.filter((m) => m.role === "member").slice(0, 8);
  const base = `/communities/${c.slug}`;
  // A link that keeps the current filters except the ones changed.
  const href = (o: { type?: string; topic?: string; sort?: string }) => {
    const next = { type: category, topic, sort: top ? "top" : undefined, q, ...o };
    const qs = new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => !!e[1]));
    return qs.size ? `${base}?${qs}` : base;
  };

  return (
    <>
      <Link href="/communities" className="et-back">
        <ArrowLeft size={14} />
        Communities
      </Link>
      <section className="et-cm-hero" style={c.cover_url ? { backgroundImage: `url(${c.cover_url})` } : undefined}>
        <div>
          <h1>
            {c.name} {c.is_official && <BadgeCheck size={20} aria-label="Official" />}
          </h1>
          {c.description && <p>{c.description}</p>}
          <small>
            <Users size={13} /> {c.members.toLocaleString()} {c.members === 1 ? "member" : "members"} · {c.joinMode === "course" && c.course ? `For students of ${c.course.title}` : JOIN_LABEL[c.joinMode]}
          </small>
          {c.owner_id !== user.id && !c.is_official && <ReportButton type="community" id={c.id} label="Report" />}
        </div>
      </section>

      <div className="et-cm-layout">
        <div className="et-cm-feed">
          {c.isMember ? (
            <>
              <Composer slug={c.slug} canModerate={c.canModerate} topics={c.topics} />
              <section className="et-card et-cm-toolbar">
                <div className="et-cm-toolbar-row">
                  <form action={base} method="get" className="et-cm-search" role="search">
                    {category && <input type="hidden" name="type" value={category} />}
                    {topic && <input type="hidden" name="topic" value={topic} />}
                    {top && <input type="hidden" name="sort" value="top" />}
                    <Search size={15} />
                    <input type="search" name="q" defaultValue={q ?? ""} maxLength={60} placeholder={`Search ${c.name}`} aria-label="Search this community" />
                  </form>
                  <nav className="et-cm-seg" aria-label="Sort posts">
                    <Link href={href({ sort: undefined })} className={top ? "" : "is-on"} scroll={false}>
                      Newest
                    </Link>
                    <Link href={href({ sort: "top" })} className={top ? "is-on" : ""} scroll={false}>
                      Top this week
                    </Link>
                  </nav>
                </div>
                <nav className="et-cm-chips" aria-label="Filter posts">
                  <Link href={href({ type: undefined })} className={`et-cm-chip${category ? "" : " is-on"}`} scroll={false}>
                    All
                  </Link>
                  {CATEGORIES.map((k) => (
                    <Link key={k.id} href={href({ type: k.id })} className={`et-cm-chip${category === k.id ? " is-on" : ""}`} scroll={false}>
                      {k.label}
                    </Link>
                  ))}
                </nav>
                {c.topics.length > 0 && (
                  <nav className="et-cm-chips" aria-label="Filter by topic">
                    {c.topics.map((t) => (
                      <Link key={t} href={href({ topic: topic === t ? undefined : t })} className={`et-cm-chip${topic === t ? " is-on" : ""}`} scroll={false}>
                        #{t}
                      </Link>
                    ))}
                  </nav>
                )}
              </section>
              <Feed key={`${category ?? "all"}:${topic ?? ""}:${q ?? ""}:${top ? "top" : "new"}:${feed.posts.map((p) => p.id).join(",")}`} initial={feed.posts} hasMore={feed.hasMore} slug={c.slug} filter={{ category, topic, q }} canModerate={c.canModerate} viewerId={user.id} />
            </>
          ) : (
            <section className="et-card et-card-pad">
              <h2 className="et-cm-join-title">Join to see posts and take part</h2>
              <JoinBox slug={c.slug} mode={c.joinMode} question={c.join_question} invite={invite ?? ""} pending={c.mine?.status === "pending"} />
            </section>
          )}
        </div>

        <aside className="et-cm-side">
          {c.isMember && (
            <section className="et-card et-card-pad">
              <b className="et-cm-side-title">About</b>
              {c.description && <p className="et-cm-about">{c.description}</p>}
              <small className="et-muted">Started {new Date(c.created_at).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</small>
              <b className="et-cm-side-title et-cm-rules-title">Rules</b>
              {c.rules ? <p className="et-cm-about et-cm-rules">{c.rules}</p> : <p className="et-muted" style={{ fontSize: 13, margin: "4px 0 0" }}>No rules set yet.</p>}
              {isOwner && (
                <div style={{ marginTop: 10 }}>
                  <RulesEditor slug={c.slug} rules={c.rules} />
                  <div style={{ marginTop: 8 }}>
                    <TopicsEditor slug={c.slug} topics={c.topics} />
                  </div>
                </div>
              )}
            </section>
          )}
          {c.isMember && members.length > 0 && (
            <section className="et-card">
              <div className="et-card-head">
                <h2>Members ({c.members.toLocaleString()})</h2>
                <Link href={`${base}/members`} className="et-link">
                  See all
                </Link>
              </div>
              <ul className="et-cm-requests">
                {[...staffRoles, ...recent].map((m) => (
                  <li key={m.userId}>
                    <Avatar src={m.avatar} initial={m.name.charAt(0).toUpperCase()} seed={m.name} className="et-cm-face" />
                    <span>
                      <b>{m.name}</b>
                      {m.role !== "member" && <small>{m.role === "owner" ? "Owner" : "Moderator"}</small>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {c.canModerate && requests.length > 0 && (
            <section className="et-card">
              <div className="et-card-head">
                <h2>Requests to join ({requests.length})</h2>
              </div>
              <ul className="et-cm-requests">
                {requests.map((r) => (
                  <li key={r.userId}>
                    <Avatar src={r.avatar} initial={r.name.charAt(0).toUpperCase()} seed={r.name} className="et-cm-face" />
                    <span>
                      <b>{r.name}</b>
                      {r.answer && <small>&ldquo;{r.answer}&rdquo;</small>}
                    </span>
                    <form action={decideRequest}>
                      <input type="hidden" name="slug" value={c.slug} />
                      <input type="hidden" name="user_id" value={r.userId} />
                      <input type="hidden" name="approve" value="1" />
                      <button type="submit" className="et-icon-btn" aria-label={`Approve ${r.name}`}>
                        <Check size={15} />
                      </button>
                    </form>
                    <form action={decideRequest}>
                      <input type="hidden" name="slug" value={c.slug} />
                      <input type="hidden" name="user_id" value={r.userId} />
                      <input type="hidden" name="approve" value="0" />
                      <button type="submit" className="et-icon-btn" aria-label={`Decline ${r.name}`}>
                        <X size={15} />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {c.canModerate && c.joinMode === "invite" && (
            <section className="et-card et-card-pad">
              <b className="et-cm-side-title">Invite link</b>
              <p className="et-muted" style={{ fontSize: 13, margin: "4px 0 10px" }}>
                Only people with this link can join.
              </p>
              <CopyLink path={`/communities/${c.slug}?invite=${c.invite_code}`} label="Copy invite link" />
            </section>
          )}
          {c.joinMode !== "invite" && (
            <section className="et-card et-card-pad">
              <b className="et-cm-side-title">Share</b>
              <p className="et-muted" style={{ fontSize: 13, margin: "4px 0 10px" }}>
                Send people the link to join.
              </p>
              <CopyLink path={`/communities/${c.slug}`} label="Copy link" />
            </section>
          )}
          {c.mine?.status === "active" && c.mine.role !== "owner" && (
            <div className="et-inline">
              <form action={toggleMute}>
                <input type="hidden" name="slug" value={c.slug} />
                <button type="submit" className="et-btn et-btn-ghost et-btn-sm" title="Announcements and mentions from here are switched off while muted">
                  {c.mine.muted ? "Unmute" : "Mute"}
                </button>
              </form>
              <form action={leaveCommunity}>
                <input type="hidden" name="slug" value={c.slug} />
                <button type="submit" className="et-btn et-btn-ghost et-btn-sm">
                  Leave community
                </button>
              </form>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
