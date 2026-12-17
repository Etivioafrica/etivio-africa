import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { render } from "./layout";
import { recipient } from "./recipients";
import { sendEmail, sentRecently, siteUrl } from "./send";

// A weekly note for members of communities with new activity: what was posted, and questions still waiting for an
// answer. Skips muted communities, people who switched off course updates, and anyone emailed in the last 6 days.
const DAYS = 7;
const excerpt = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export async function sendCommunityDigests(): Promise<number> {
  const db = createAdminClient();
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString();
  const { data: posts } = await db
    .from("community_posts")
    .select("id, community_id, author_id, category, body, comment_count, created_at, community:communities(name, slug, status)")
    .eq("hidden", false)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(2000);
  const active = (posts ?? []).filter((p) => p.community?.status === "active");
  const byCommunity = Map.groupBy(active, (p) => p.community_id);
  if (!byCommunity.size) return 0;

  const { data: members } = await db
    .from("community_members")
    .select("community_id, user_id")
    .in("community_id", [...byCommunity.keys()])
    .eq("status", "active")
    .eq("muted", false)
    .limit(20000);
  const byUser = Map.groupBy(members ?? [], (m) => m.user_id);

  let sent = 0;
  // A run handles up to 400 people; the next run carries on with the rest (nobody is emailed twice).
  const LIMIT = 400;
  for (const [userId, mine] of byUser) {
    if (sent >= LIMIT) break;
    if (await sentRecently("community_digest", userId, 6 * 24 * 60)) continue;
    const sections = mine
      .map((m) => ({ id: m.community_id, posts: (byCommunity.get(m.community_id) ?? []).filter((p) => p.author_id !== userId) }))
      .filter((s) => s.posts.length)
      .slice(0, 3);
    if (!sections.length) continue;
    const r = await recipient(userId, "course_updates");
    if (!r) continue;

    const blocks: Parameters<typeof render>[0]["blocks"] = [];
    for (const s of sections) {
      const c = s.posts[0].community!;
      blocks.push({ p: `${c.name}: ${s.posts.length} new ${s.posts.length === 1 ? "post" : "posts"} this week.` });
      blocks.push({ list: s.posts.slice(0, 3).map((p) => excerpt(p.body.replace(/\s+/g, " "), 110)) });
      const open = s.posts.filter((p) => p.category === "question" && p.comment_count === 0).length;
      if (open) blocks.push({ p: `${open} ${open === 1 ? "question is" : "questions are"} still waiting for an answer. Can you help?` });
    }
    const first = sections[0].posts[0].community!;
    const email = render({
      banner: "announcement",
      preheader: `What's new in ${first.name} this week.`,
      heading: "This week in your communities",
      greeting: r.name,
      blocks,
      cta: { label: "Open your communities", url: `${siteUrl()}/communities` },
      reason: "You're getting this because you're in a community on Etivio. Mute a community or turn off course updates in Settings to stop these.",
    });
    const res = await sendEmail({ to: r.email, userId, kind: "community_digest", ref: userId, subject: "This week in your Etivio communities", ...email });
    if (res.ok) sent++;
  }
  return sent;
}
