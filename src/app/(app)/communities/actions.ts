"use server";
import { redirect } from "next/navigation";
import { activeAccess } from "@/lib/access";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { featureOn } from "@/lib/data/features";
import { FEED_PAGE, canCreateCommunity, MAX_MODERATORS, MAX_TOPICS, communityFeed, getCommunity, isCategory, memberRoles, type Category, type JoinMode } from "@/lib/data/communities";
import { slugify } from "@/lib/format";
import { moderate } from "@/lib/moderation";
import { keyFromUrl } from "@/lib/r2";

type Result = { ok?: string; error?: string };
const str = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);
const MODES: JoinMode[] = ["open", "request", "course", "invite"];

async function viewer() {
  const user = await getCurrentUser();
  if (!(await featureOn("communities"))) redirect("/learn");
  return user;
}

// Join under the community's rule: open joins straight away, request waits for approval, course needs enrolment,
// invite needs the code from the invite link.
export async function joinCommunity(_prev: Result | null, fd: FormData): Promise<Result> {
  const user = await viewer();
  const db = createAdminClient();
  const c = await getCommunity(str(fd, "slug", 80), user.id, user.roles);
  if (!c) return { error: "That community wasn't found." };
  if (c.mine?.status === "active") return { ok: "You're already a member." };
  if (c.mine?.status === "banned") return { error: "You can't join this community." };
  let status: "active" | "pending" = "active";
  let answer: string | null = null;
  if (c.joinMode === "request") {
    answer = str(fd, "answer", 500);
    if (c.join_question && answer.length < 2) return { error: "Answer the question to send your request." };
    status = "pending";
    const mod = await moderate("community", user.id, [answer], `/communities/${c.slug}`);
    if (mod.error) return { error: mod.error };
  } else if (c.joinMode === "course") {
    const { data: enrolled } = c.course_id ? await db.from("enrollments").select("user_id").eq("course_id", c.course_id).eq("user_id", user.id).or(activeAccess()).maybeSingle() : { data: null };
    if (!enrolled) return { error: "This community is for students of its course. Enrol in the course to join." };
  } else if (c.joinMode === "invite") {
    if (str(fd, "invite", 40) !== c.invite_code) return { error: "This community is invite only. Ask a member for the invite link." };
  }
  const { error } = await db.from("community_members").upsert({ community_id: c.id, user_id: user.id, role: "member", status, answer }, { onConflict: "community_id,user_id" });
  if (error) return { error: "Couldn't join just now. Try again." };
  refresh();
  return { ok: status === "pending" ? "Request sent. You'll get in once a moderator approves it." : `Welcome to ${c.name}.` };
}

// Turns announcements and mentions from this community off (or back on) without leaving it.
export async function toggleMute(fd: FormData) {
  const user = await viewer();
  const db = createAdminClient();
  const c = await getCommunity(str(fd, "slug", 80), user.id, user.roles);
  if (!c || c.mine?.status !== "active") return;
  await db.from("community_members").update({ muted: !c.mine.muted }).eq("community_id", c.id).eq("user_id", user.id);
  refresh();
}

export async function leaveCommunity(fd: FormData) {
  const user = await viewer();
  const db = createAdminClient();
  const { data: c } = await db.from("communities").select("id, slug").eq("slug", str(fd, "slug", 80)).maybeSingle();
  if (!c) return;
  // Owners stay; they'd hand the community over first.
  await db.from("community_members").delete().eq("community_id", c.id).eq("user_id", user.id).neq("role", "owner");
  refresh();
}

export async function createPost(_prev: Result | null, fd: FormData): Promise<Result> {
  const user = await viewer();
  const c = await getCommunity(str(fd, "slug", 80), user.id, user.roles);
  if (!c || !c.isMember) return { error: "Join the community to post." };
  const body = str(fd, "body", 5000);
  if (body.length < 2) return { error: "Write something first." };
  const mod = await moderate("community_post", user.id, [body], `/communities/${c.slug}`);
  if (mod.error) return { error: mod.error };
  // A picture must be one uploaded to our own storage; the category falls back to a plain discussion.
  const picture = str(fd, "image_url", 500);
  const image = keyFromUrl(picture) ? picture : null;
  const rawCategory = str(fd, "category", 20);
  const category: Category = isCategory(rawCategory) ? rawCategory : "discussion";
  if (category === "announcement" && !c.canModerate) return { error: "Only the owner and moderators can post announcements." };
  // One of the owner's topics (or none).
  const rawTopic = str(fd, "topic", 24);
  const topic = c.topics.includes(rawTopic) ? rawTopic : null;
  // A member's first posts in a community wait for a moderator, so a new account can't flood it. Moderators and the
  // owner are never held.
  const db = createAdminClient();
  let review = false;
  if (!c.canModerate) {
    const { count } = await db.from("community_posts").select("id", { count: "exact", head: true }).eq("community_id", c.id).eq("author_id", user.id).eq("pending_review", false).eq("hidden", false);
    review = (count ?? 0) < NEW_MEMBER_POSTS;
    if (review) {
      const { count: waiting } = await db.from("community_posts").select("id", { count: "exact", head: true }).eq("community_id", c.id).eq("author_id", user.id).eq("pending_review", true);
      if ((waiting ?? 0) >= NEW_MEMBER_POSTS) return { error: "A moderator is still checking your earlier posts. You can post again once they show." };
    }
  }
  const { data, error } = await db.from("community_posts").insert({ community_id: c.id, author_id: user.id, body, image_url: image, category, topic, hidden: mod.hold || review, pending_review: review }).select("id").single();
  if (error) return { error: "Couldn't post. Try again." };
  await mod.record(data?.id);
  if (review) await notifyReviewers(c, user.name || "A new member");
  if (!mod.hold && !review) await notifyMentions(c, user, body);
  refresh();
  return { ok: mod.hold ? "Posted. It shows to others once the team has checked it." : review ? "Posted. A moderator checks your first posts before they show to everyone." : "Posted." };
}

// Tells members who are @mentioned in a post or comment (only people in this community, never the writer, and not
// anyone who has muted it).
async function notifyMentions(c: { id: string; slug: string; name: string }, from: { id: string; name?: string | null }, text: string) {
  const names = [...new Set([...text.matchAll(/(?:^|[^\w@])@([a-z0-9_.]{2,30})/gi)].map((m) => m[1].toLowerCase().replace(/\.+$/, "")))].slice(0, 10);
  if (!names.length) return;
  const db = createAdminClient();
  const { data: people } = await db.from("profiles").select("id, username").in("username", names).eq("status", "active");
  const ids = (people ?? []).map((p) => p.id).filter((id) => id !== from.id);
  if (!ids.length) return;
  const { data: members } = await db.from("community_members").select("user_id").eq("community_id", c.id).eq("status", "active").eq("muted", false).in("user_id", ids);
  const rows = (members ?? []).map((m) => ({ user_id: m.user_id, kind: "mention", title: `${from.name || "Someone"} mentioned you in ${c.name}`, body: text.slice(0, 200), href: `/communities/${c.slug}` }));
  if (rows.length) await db.from("notifications").insert(rows);
}

// Your first few posts in a community are held for a moderator's check.
const NEW_MEMBER_POSTS = 2;

// Tells the owner and moderators that a post is waiting for them.
async function notifyReviewers(c: { id: string; slug: string; name: string }, who: string) {
  const db = createAdminClient();
  const { data } = await db.from("community_members").select("user_id").eq("community_id", c.id).eq("status", "active").in("role", ["owner", "moderator"]);
  const rows = (data ?? []).map((m) => ({ user_id: m.user_id, kind: "community", title: `A post is waiting in ${c.name}`, body: `${who} is new here. Check their post.`, href: `/communities/${c.slug}` }));
  if (rows.length) await db.from("notifications").insert(rows);
}

// The post's community, and what this person may do there.
async function postAccess(postId: string) {
  const user = await viewer();
  const db = createAdminClient();
  const { data: post } = await db.from("community_posts").select("id, author_id, community:communities(slug)").eq("id", postId).maybeSingle();
  if (!post?.community) return null;
  const c = await getCommunity(post.community.slug, user.id, user.roles);
  if (!c) return null;
  return { user, db, post, c };
}

export async function addComment(postId: string, body: string): Promise<Result & { comment?: { id: string; body: string; createdAt: string; author: string } }> {
  const a = await postAccess(postId);
  if (!a || !a.c.isMember) return { error: "Join the community to comment." };
  const text = body.trim().slice(0, 2000);
  if (!text) return { error: "Write a comment first." };
  const mod = await moderate("community_comment", a.user.id, [text], `/communities/${a.c.slug}`);
  if (mod.error) return { error: mod.error };
  const { data, error } = await a.db.from("community_comments").insert({ post_id: postId, author_id: a.user.id, body: text, hidden: mod.hold }).select("id, body, created_at").single();
  if (error || !data) return { error: "Couldn't comment. Try again." };
  await mod.record(data.id);
  if (!mod.hold) await notifyMentions(a.c, a.user, text);
  return { comment: { id: data.id, body: data.body, createdAt: data.created_at, author: a.user.name || "You" } };
}

export async function loadComments(postId: string) {
  const a = await postAccess(postId);
  if (!a || !a.c.isMember) return [];
  const { data } = await a.db.from("community_comments").select("id, body, created_at, edited_at, hidden, author_id, author:profiles!community_comments_author_id_fkey(full_name)").eq("post_id", postId).order("created_at").limit(200);
  // Held comments show only to whoever wrote them and to moderators.
  const roles = await memberRoles(a.c.id, (data ?? []).map((c) => c.author_id));
  return (data ?? []).filter((c) => !c.hidden || c.author_id === a.user.id || a.c.canModerate).map((c) => ({ id: c.id, body: c.body, createdAt: c.created_at, editedAt: c.edited_at, author: c.author?.full_name || "Member", role: roles.get(c.author_id ?? ""), mine: c.author_id === a.user.id }));
}

export async function toggleLike(postId: string): Promise<{ liked?: boolean; error?: string }> {
  const a = await postAccess(postId);
  if (!a || !a.c.isMember) return { error: "Join the community first." };
  const { data: had } = await a.db.from("community_likes").select("post_id").eq("post_id", postId).eq("user_id", a.user.id).maybeSingle();
  if (had) await a.db.from("community_likes").delete().eq("post_id", postId).eq("user_id", a.user.id);
  else await a.db.from("community_likes").insert({ post_id: postId, user_id: a.user.id });
  return { liked: !had };
}

export async function deletePost(fd: FormData) {
  const a = await postAccess(str(fd, "post_id", 40));
  if (!a || (a.post.author_id !== a.user.id && !a.c.canModerate)) return;
  await a.db.from("community_posts").delete().eq("id", a.post.id);
  refresh();
}

export async function pinPost(fd: FormData) {
  const a = await postAccess(str(fd, "post_id", 40));
  if (!a || !a.c.canModerate) return;
  await a.db.from("community_posts").update({ pinned: fd.get("pinned") === "1" }).eq("id", a.post.id);
  refresh();
}

// Authors can fix their own post. The new text is checked again, and a post that gets held goes back to waiting.
export async function editPost(postId: string, body: string): Promise<Result> {
  const a = await postAccess(postId);
  if (!a || a.post.author_id !== a.user.id) return { error: "You can only edit your own posts." };
  const text = body.trim().slice(0, 5000);
  if (text.length < 2) return { error: "Write something first." };
  const mod = await moderate("community_post", a.user.id, [text], `/communities/${a.c.slug}`);
  if (mod.error) return { error: mod.error };
  const { error } = await a.db.from("community_posts").update({ body: text, edited_at: new Date().toISOString(), ...(mod.hold ? { hidden: true } : {}) }).eq("id", postId);
  if (error) return { error: "Couldn't save. Try again." };
  await mod.record(postId);
  refresh();
  return { ok: mod.hold ? "Saved. It shows to others once the team has checked it." : "Saved." };
}

export async function editComment(commentId: string, body: string): Promise<Result & { body?: string; editedAt?: string }> {
  const user = await viewer();
  const db = createAdminClient();
  const { data: row } = await db.from("community_comments").select("id, author_id, post:community_posts(id)").eq("id", commentId).maybeSingle();
  if (!row?.post || row.author_id !== user.id) return { error: "You can only edit your own comments." };
  const a = await postAccess(row.post.id);
  if (!a || !a.c.isMember) return { error: "Join the community first." };
  const text = body.trim().slice(0, 2000);
  if (!text) return { error: "Write a comment first." };
  const mod = await moderate("community_comment", user.id, [text], `/communities/${a.c.slug}`);
  if (mod.error) return { error: mod.error };
  const editedAt = new Date().toISOString();
  const { error } = await db.from("community_comments").update({ body: text, edited_at: editedAt, ...(mod.hold ? { hidden: true } : {}) }).eq("id", commentId);
  if (error) return { error: "Couldn't save. Try again." };
  await mod.record(commentId);
  return { ok: "Saved.", body: text, editedAt };
}

// The next page of the feed, older than the last post the person has seen.
export async function loadMorePosts(slug: string, before: string, filter: { category?: string; topic?: string; q?: string } = {}) {
  const user = await viewer();
  const c = await getCommunity(slug.slice(0, 80), user.id, user.roles);
  if (!c || !c.isMember || Number.isNaN(Date.parse(before))) return { posts: [], hasMore: false };
  return communityFeed(c.id, user.id, c.canModerate, { before, category: isCategory(filter.category) ? filter.category : undefined, topic: c.topics.includes(filter.topic ?? "") ? filter.topic : undefined, q: filter.q?.slice(0, 60), limit: FEED_PAGE });
}

// A moderator lets a held post from a new member through.
export async function approvePost(fd: FormData) {
  const a = await postAccess(str(fd, "post_id", 40));
  if (!a || !a.c.canModerate) return;
  const { data: post } = await a.db.from("community_posts").update({ hidden: false, pending_review: false }).eq("id", a.post.id).eq("pending_review", true).select("body, author_id").maybeSingle();
  // The author can be gone (account deleted); then there's nobody to tell.
  if (post?.author_id) {
    await a.db.from("notifications").insert({ user_id: post.author_id, kind: "community", title: `Your post is live in ${a.c.name}`, body: post.body.slice(0, 200), href: `/communities/${a.c.slug}` });
    await notifyMentions(a.c, { id: post.author_id }, post.body);
  }
  refresh();
}

// The owner sets the topics members can tag posts with (up to 8, short words).
export async function updateTopics(_prev: Result | null, fd: FormData): Promise<Result> {
  const user = await viewer();
  const c = await getCommunity(str(fd, "slug", 80), user.id, user.roles);
  if (!c || !(c.mine?.role === "owner" || user.roles.includes("super_admin"))) return { error: "Only the owner can change the topics." };
  const topics = [...new Set(String(fd.get("topics") ?? "").split(/[\n,]/).map((t) => t.trim().replace(/\s+/g, " ").slice(0, 24)).filter(Boolean))].slice(0, MAX_TOPICS);
  if (topics.length) {
    const mod = await moderate("community", user.id, topics, `/communities/${c.slug}`);
    if (mod.error) return { error: mod.error };
  }
  const { error } = await createAdminClient().from("communities").update({ topics }).eq("id", c.id);
  if (error) return { error: "Couldn't save. Try again." };
  refresh();
  return { ok: topics.length ? "Topics saved." : "Topics cleared." };
}

// Owners (and Etivio staff) set the community's rules, shown to everyone in the sidebar.
export async function updateRules(_prev: Result | null, fd: FormData): Promise<Result> {
  const user = await viewer();
  const c = await getCommunity(str(fd, "slug", 80), user.id, user.roles);
  if (!c || !(c.mine?.role === "owner" || user.roles.includes("super_admin"))) return { error: "Only the owner can change the rules." };
  const rules = str(fd, "rules", 2000);
  if (rules) {
    const mod = await moderate("community", user.id, [rules], `/communities/${c.slug}`);
    if (mod.error) return { error: mod.error };
  }
  const { error } = await createAdminClient().from("communities").update({ rules: rules || null }).eq("id", c.id);
  if (error) return { error: "Couldn't save. Try again." };
  refresh();
  return { ok: "Rules saved." };
}

// Moderators remove (ban) a member; only the owner can touch a moderator, and nobody can touch the owner.
export async function removeMember(fd: FormData) {
  const user = await viewer();
  const c = await getCommunity(str(fd, "slug", 80), user.id, user.roles);
  if (!c?.canModerate) return;
  const target = str(fd, "user_id", 40);
  if (target === user.id) return;
  const db = createAdminClient();
  const { data: row } = await db.from("community_members").select("role").eq("community_id", c.id).eq("user_id", target).maybeSingle();
  if (!row || row.role === "owner") return;
  const isOwner = c.mine?.role === "owner" || user.roles.includes("super_admin");
  if (row.role === "moderator" && !isOwner) return;
  await db.from("community_members").update({ status: "banned", role: "member" }).eq("community_id", c.id).eq("user_id", target);
  refresh();
}

// The owner makes a member a moderator, or takes it back.
export async function setModerator(fd: FormData) {
  const user = await viewer();
  const c = await getCommunity(str(fd, "slug", 80), user.id, user.roles);
  if (!c || !(c.mine?.role === "owner" || user.roles.includes("super_admin"))) return;
  const target = str(fd, "user_id", 40);
  if (fd.get("make") === "1") {
    const { count } = await createAdminClient().from("community_members").select("user_id", { count: "exact", head: true }).eq("community_id", c.id).eq("role", "moderator");
    if ((count ?? 0) >= MAX_MODERATORS) return;
  }
  await createAdminClient().from("community_members").update({ role: fd.get("make") === "1" ? "moderator" : "member" }).eq("community_id", c.id).eq("user_id", target).eq("status", "active").neq("role", "owner");
  refresh();
}

// Approve or turn down a join request.
export async function decideRequest(fd: FormData) {
  const user = await viewer();
  const c = await getCommunity(str(fd, "slug", 80), user.id, user.roles);
  if (!c?.canModerate) return;
  const db = createAdminClient();
  const target = str(fd, "user_id", 40);
  if (fd.get("approve") === "1") await db.from("community_members").update({ status: "active", joined_at: new Date().toISOString() }).eq("community_id", c.id).eq("user_id", target).eq("status", "pending");
  else await db.from("community_members").delete().eq("community_id", c.id).eq("user_id", target).eq("status", "pending");
  refresh();
}

export async function createCommunity(_prev: Result | null, fd: FormData): Promise<Result> {
  const user = await viewer();
  if (!canCreateCommunity(user.roles)) return { error: "Only tutors, coaches and admins can create communities." };
  const db = createAdminClient();
  const name = str(fd, "name", 80);
  if (name.length < 3) return { error: "Give the community a name of at least 3 characters." };
  const mod = await moderate("community", user.id, [name, str(fd, "description", 600), str(fd, "join_question", 200), str(fd, "rules", 2000)]);
  if (mod.error) return { error: mod.error };
  const joinMode = (MODES.includes(str(fd, "join_mode", 10) as JoinMode) ? str(fd, "join_mode", 10) : "open") as JoinMode;
  const courseId = str(fd, "course_id", 40) || null;
  if (joinMode === "course") {
    if (!courseId) return { error: "Pick the course whose students can join." };
    const { data: course } = await db.from("courses").select("instructor_id").eq("id", courseId).maybeSingle();
    if (!course) return { error: "That course wasn't found." };
    const staff = user.roles.includes("super_admin");
    if (!staff && course.instructor_id !== user.id) return { error: "You can only link a course you teach." };
  }
  // Only covers uploaded to our own storage.
  const cover = str(fd, "cover_url", 500);
  const coverUrl = keyFromUrl(cover) ? cover : null;
  const base = slugify(name).slice(0, 50) || "community";
  let id: string | null = null;
  let slug = base;
  for (let attempt = 0; attempt < 4 && !id; attempt++) {
    slug = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await db
      .from("communities")
      .insert({
        slug,
        name,
        description: str(fd, "description", 600) || null,
        cover_url: coverUrl,
        owner_id: user.id,
        join_mode: joinMode,
        course_id: joinMode === "course" ? courseId : null,
        join_question: joinMode === "request" ? str(fd, "join_question", 200) || null : null,
        rules: str(fd, "rules", 2000) || null,
        is_official: user.roles.includes("super_admin") && fd.get("official") === "on",
      })
      .select("id")
      .single();
    if (data) id = data.id;
    else if (error?.code !== "23505") return { error: "Couldn't create the community. Try again." };
  }
  if (!id) return { error: "That name is taken. Try another." };
  await db.from("community_members").insert({ community_id: id, user_id: user.id, role: "owner", status: "active" });
  await mod.record(id);
  redirect(`/communities/${slug}`);
}
