import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// The north star (roadmap step 8, white paper section 22): verified useful outcomes per month.
//   accepted answers + completed project milestones + reused resources + documented learning applications.
// Each outcome is counted once (deduplicated by kind and id). Country is the person's own country, else their signup country.

export const OUTCOME_KINDS = [
  { key: "answer", label: "Accepted answers", hint: "Highway answers the asker accepted" },
  { key: "milestone", label: "Milestones completed", hint: "Open project milestones marked done" },
  { key: "reuse", label: "Resources reused", hint: "Products downloaded by someone other than their maker, once per person" },
  { key: "applied", label: "Learning applied", hint: "Project work handed in, and open projects published" },
] as const;
export type OutcomeKind = (typeof OUTCOME_KINDS)[number]["key"];

type Outcome = { kind: OutcomeKind; id: string; userId: string | null; at: string };

const CAP = 5000;

async function outcomesBetween(from: string, to: string): Promise<Outcome[]> {
  const db = createAdminClient();
  const [accepted, milestones, downloads, submissions, published] = await Promise.all([
    db.from("campus_posts").select("accepted_comment_id").eq("hidden", false).not("accepted_comment_id", "is", null).limit(CAP),
    db.from("campus_team_milestones").select("id, created_by, done_at").eq("status", "done").gte("done_at", from).lt("done_at", to).limit(CAP),
    db.from("product_downloads").select("product_id, user_id, created_at, product:products(creator_id)").gte("created_at", from).lt("created_at", to).limit(CAP),
    db.from("project_submissions").select("id, user_id, created_at").neq("status", "hidden").gte("created_at", from).lt("created_at", to).limit(CAP),
    db.from("campus_teams").select("id, owner_id, published_at").eq("status", "published").eq("hidden", false).gte("published_at", from).lt("published_at", to).limit(CAP),
  ]);
  const ids = (accepted.data ?? []).map((p) => p.accepted_comment_id!).filter(Boolean);
  const { data: answers } = ids.length ? await db.from("campus_comments").select("id, author_id, created_at").in("id", ids.slice(0, 1000)).gte("created_at", from).lt("created_at", to) : { data: [] };

  const out = new Map<string, Outcome>();
  const add = (o: Outcome) => out.set(`${o.kind}:${o.id}`, o);
  for (const a of answers ?? []) add({ kind: "answer", id: a.id, userId: a.author_id, at: a.created_at });
  for (const m of milestones.data ?? []) add({ kind: "milestone", id: m.id, userId: m.created_by, at: m.done_at! });
  for (const d of downloads.data ?? []) {
    const creator = (d.product as { creator_id: string } | null)?.creator_id;
    if (!d.user_id || d.user_id === creator) continue;
    // One reuse per person per resource, credited to the maker whose work was reused.
    add({ kind: "reuse", id: `${d.product_id}:${d.user_id}`, userId: creator ?? null, at: d.created_at });
  }
  for (const s of submissions.data ?? []) add({ kind: "applied", id: `s:${s.id}`, userId: s.user_id, at: s.created_at });
  for (const t of published.data ?? []) add({ kind: "applied", id: `t:${t.id}`, userId: t.owner_id, at: t.published_at! });
  return [...out.values()];
}

async function countries(ids: string[]) {
  const map = new Map<string, string>();
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += 500) {
    const { data } = await createAdminClient().from("profiles").select("id, country, signup_country").in("id", unique.slice(i, i + 500));
    for (const p of data ?? []) map.set(p.id, p.country || p.signup_country || "Unknown");
  }
  return map;
}

export type OutcomeReport = {
  month: string;
  total: number;
  previous: number;
  byKind: Record<OutcomeKind, number>;
  byCountry: { country: string; total: number; byKind: Record<OutcomeKind, number> }[];
  contributors: number;
  firstTime: number;
  support: { label: string; value: string; hint: string }[];
};

const zero = (): Record<OutcomeKind, number> => ({ answer: 0, milestone: 0, reuse: 0, applied: 0 });
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "No data");

// `month` is YYYY-MM (UTC). Defaults to the current month.
export async function outcomeReport(month?: string): Promise<OutcomeReport> {
  const now = new Date();
  const [y, m] = month && /^\d{4}-\d{2}$/.test(month) ? month.split("-").map(Number) : [now.getUTCFullYear(), now.getUTCMonth() + 1];
  const from = new Date(Date.UTC(y, m - 1, 1));
  const to = new Date(Date.UTC(y, m, 1));
  const prevFrom = new Date(Date.UTC(y, m - 2, 1));
  const db = createAdminClient();

  const [current, previous, before] = await Promise.all([
    outcomesBetween(from.toISOString(), to.toISOString()),
    outcomesBetween(prevFrom.toISOString(), from.toISOString()),
    outcomesBetween("2000-01-01T00:00:00Z", from.toISOString()),
  ]);
  const people = current.map((o) => o.userId).filter(Boolean) as string[];
  const where = await countries(people);

  const byKind = zero();
  const byCountry = new Map<string, Record<OutcomeKind, number>>();
  for (const o of current) {
    byKind[o.kind] += 1;
    const c = o.userId ? (where.get(o.userId) ?? "Unknown") : "Unknown";
    const row = byCountry.get(c) ?? zero();
    row[o.kind] += 1;
    byCountry.set(c, row);
  }
  const earlier = new Set(before.map((o) => o.userId).filter(Boolean));
  const contributors = new Set(people);

  // Supporting signals.
  const iso = (d: Date) => d.toISOString();
  const [searches, teamsMade, teamsPublished, reports, resolved, cohort, retained, teamMembers] = await Promise.all([
    db.from("search_history").select("results").gte("created_at", iso(from)).lt("created_at", iso(to)).limit(CAP),
    db.from("campus_teams").select("id", { count: "exact", head: true }).lt("created_at", iso(to)),
    db.from("campus_teams").select("id", { count: "exact", head: true }).eq("status", "published"),
    db.from("moderation_flags").select("id", { count: "exact", head: true }).not("reporter_id", "is", null).gte("created_at", iso(from)).lt("created_at", iso(to)),
    db.from("moderation_flags").select("created_at, resolved_at").not("resolved_at", "is", null).gte("resolved_at", iso(from)).lt("resolved_at", iso(to)).limit(CAP),
    db.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", iso(new Date(from.getTime() - 60 * 86_400_000))).lt("created_at", iso(new Date(from.getTime() - 30 * 86_400_000))),
    db.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", iso(new Date(from.getTime() - 60 * 86_400_000))).lt("created_at", iso(new Date(from.getTime() - 30 * 86_400_000))).gte("last_seen_at", iso(new Date(from.getTime() - 30 * 86_400_000))),
    db.from("campus_team_members").select("team_id, user_id").eq("status", "active").limit(CAP),
  ]);
  const s = searches.data ?? [];
  const hours = (resolved.data ?? []).map((r) => (new Date(r.resolved_at!).getTime() - new Date(r.created_at).getTime()) / 3_600_000).sort((a, b) => a - b);
  const median = hours.length ? hours[Math.floor(hours.length / 2)] : null;
  // Projects whose active members come from two or more countries.
  const members = teamMembers.data ?? [];
  const memberCountry = await countries(members.map((x) => x.user_id));
  const perTeam = new Map<string, Set<string>>();
  for (const x of members) {
    const c = memberCountry.get(x.user_id);
    if (!c || c === "Unknown") continue;
    perTeam.set(x.team_id, (perTeam.get(x.team_id) ?? new Set()).add(c));
  }
  const crossCountry = [...perTeam.values()].filter((v) => v.size > 1).length;

  return {
    month: `${y}-${String(m).padStart(2, "0")}`,
    total: current.length,
    previous: previous.length,
    byKind,
    byCountry: [...byCountry.entries()].map(([country, k]) => ({ country, total: Object.values(k).reduce((a, b) => a + b, 0), byKind: k })).sort((a, b) => b.total - a.total),
    contributors: contributors.size,
    firstTime: [...contributors].filter((u) => !earlier.has(u)).length,
    support: [
      { label: "Search success", value: pct(s.filter((r) => r.results > 0).length, s.length), hint: `Of ${s.length} ${s.length === 1 ? "search" : "searches"} this month, the share that found something` },
      { label: "First useful contribution", value: String([...contributors].filter((u) => !earlier.has(u)).length), hint: "People whose first outcome came this month" },
      { label: "30-day retention", value: pct(retained.count ?? 0, cohort.count ?? 0), hint: "People who joined 30 to 60 days before the month and came back in the last 30 days" },
      { label: "Project completion", value: pct(teamsPublished.count ?? 0, teamsMade.count ?? 0), hint: "Open projects published, of all started" },
      { label: "Cross-country projects", value: String(crossCountry), hint: "Projects with members from two or more countries" },
      { label: "Safety reports", value: String(reports.count ?? 0), hint: "Reports people sent this month" },
      { label: "Correction time", value: median === null ? "No data" : median < 24 ? `${Math.round(median)} h` : `${Math.round(median / 24)} days`, hint: "Median time to resolve a report or flag" },
    ],
  };
}
