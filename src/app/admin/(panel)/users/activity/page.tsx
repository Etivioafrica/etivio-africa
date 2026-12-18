import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, Clock, Radio, UserRound, Users } from "lucide-react";
import { PageHead, StatStrip } from "@/components/dash/ui";
import { Avatar } from "@/components/dash/Avatar";
import { requireAdmin } from "@/lib/admin";
import { countryName } from "@/lib/countries";
import { formatDateTime } from "@/lib/format";
import { AutoRefresh } from "./AutoRefresh";

export const metadata = { title: "Activity" };

// "Online" means a page was opened in the last 5 minutes. Read from the visit tracker, so someone reading one page
// for longer than that without clicking drops off until their next page.
const ONLINE_MIN = 5;

function ago(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return "Just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} d ago` : formatDateTime(iso);
}

// The time this page is read at (the page is rendered fresh on each request).
const clock = () => Date.now();

type Visit = {
  visitor_id: string;
  user_id: string | null;
  last_path: string | null;
  landing_path: string;
  country: string | null;
  city: string | null;
  device: string | null;
  browser: string | null;
  pages: number;
  last_seen_at: string;
};
const FIELDS = "visitor_id, user_id, last_path, landing_path, country, city, device, browser, pages, last_seen_at";

type Params = { searchParams: Promise<{ view?: string; q?: string }> };

export default function UserActivity({ searchParams }: Params) {
  return (
    <div className="et-page">
      <PageHead title="Activity" sub="Who is on Etivio right now, and when each person was last active." />
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Db = Awaited<ReturnType<typeof requireAdmin>>["db"];

// The database sends at most 1,000 rows per request, so read in pages (newest first) until `enough` says stop.
async function pages<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown[] | null }>, enough: (rows: T[]) => boolean, max = 50) {
  const rows: T[] = [];
  for (let i = 0; i < max; i++) {
    const { data } = await read(i * 1000, i * 1000 + 999);
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < 1000 || enough(rows)) break;
  }
  return rows;
}

const distinctUsers = (db: Db, since: string) =>
  pages<{ user_id: string }>(
    (a, b) => db.from("visits").select("user_id").not("user_id", "is", null).gte("last_seen_at", since).order("last_seen_at", { ascending: false }).range(a, b),
    () => false,
  ).then((rows) => new Set(rows.map((r) => r.user_id)).size);

async function Body({ searchParams }: Params) {
  const { db } = await requireAdmin("users");
  const sp = await searchParams;
  const view = sp.view === "seen" ? "seen" : "online";
  const q = sp.q?.trim().slice(0, 60) ?? "";
  const now = clock();
  const onlineSince = new Date(now - ONLINE_MIN * 60_000).toISOString();
  const daySince = new Date(now - 864e5).toISOString();
  const weekSince = new Date(now - 7 * 864e5).toISOString();

  // Newest visit per signed-in person and per guest browser.
  const [{ data: onlineRows }, activeToday, activeWeek] = await Promise.all([
    db.from("visits").select(FIELDS).gte("last_seen_at", onlineSince).order("last_seen_at", { ascending: false }).limit(1000),
    distinctUsers(db, daySince),
    distinctUsers(db, weekSince),
  ]);
  const latest = (rows: Visit[]) => {
    const seen = new Map<string, Visit>();
    for (const r of rows) {
      const key = r.user_id ?? `guest:${r.visitor_id}`;
      if (!seen.has(key)) seen.set(key, r);
    }
    return [...seen.values()];
  };
  const online = latest((onlineRows ?? []) as Visit[]);
  const onlineMembers = online.filter((v) => v.user_id).length;

  // Last seen: people matching the search, or everyone seen in the last 90 days, most recent first.
  let seenList: Visit[] = [];
  if (view === "seen") {
    let ids: string[] | null = null;
    if (q) {
      const term = q.replace(/[\\%_,()]/g, " ");
      const { data } = await db.from("profiles").select("id").or(`full_name.ilike.%${term}%,username.ilike.%${term}%`).limit(100);
      ids = (data ?? []).map((p) => p.id);
    }
    if (!ids || ids.length) {
      const since = new Date(now - 90 * 864e5).toISOString();
      const rows = await pages<Visit>(
        (a, b) => {
          const base = db.from("visits").select(FIELDS).not("user_id", "is", null);
          return (ids ? base.in("user_id", ids) : base.gte("last_seen_at", since)).order("last_seen_at", { ascending: false }).range(a, b);
        },
        (got) => new Set(got.map((r) => r.user_id)).size >= 200,
        20,
      );
      seenList = latest(rows).slice(0, 200);
    }
  }

  const list = view === "online" ? online : seenList;
  const userIds = [...new Set(list.map((v) => v.user_id).filter(Boolean))] as string[];
  const { data: people } = userIds.length ? await db.from("profiles").select("id, full_name, username, avatar_url").in("id", userIds) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p]));

  const tab = (v: string, label: string) => (
    <Link href={v === "online" ? "/admin/users/activity" : `/admin/users/activity?view=${v}`} className={view === v ? "is-on" : ""}>
      {label}
    </Link>
  );

  return (
    <>
      {view === "online" && <AutoRefresh seconds={30} />}

      <StatStrip
        items={[
          { label: "Online now", value: online.length, icon: Radio, hint: `Opened a page in the last ${ONLINE_MIN} minutes` },
          { label: "Signed in online", value: onlineMembers, icon: UserRound },
          { label: "Guests online", value: online.length - onlineMembers, icon: Users },
          { label: "Active today", value: activeToday, icon: Clock, hint: "Signed-in people, last 24 hours" },
          { label: "Active this week", value: activeWeek, icon: CalendarDays, hint: "Signed-in people, last 7 days" },
        ]}
      />

      <section className="et-card">
        <div className="et-filters">
          <nav className="et-tabs" aria-label="Activity">
            {tab("online", `Online now (${online.length})`)}
            {tab("seen", "Last seen")}
          </nav>
          {view === "seen" && (
            <form action="/admin/users/activity" className="et-inline" style={{ marginLeft: "auto" }}>
              <input type="hidden" name="view" value="seen" />
              <input name="q" defaultValue={q} className="et-input" placeholder="Search by name or username" aria-label="Search people" />
              <button type="submit" className="et-btn et-btn-ghost et-btn-sm">
                Search
              </button>
            </form>
          )}
        </div>

        {list.length ? (
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>{view === "online" ? "On page" : "Last page"}</th>
                  <th>Where</th>
                  <th>Device</th>
                  <th>{view === "online" ? "Active" : "Last seen"}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((v) => {
                  const p = v.user_id ? who.get(v.user_id) : null;
                  const name = p ? p.full_name || p.username || "Unnamed" : "Guest";
                  const page = v.last_path ?? v.landing_path;
                  return (
                    <tr key={v.user_id ?? v.visitor_id}>
                      <td>
                        <div className="et-activity-who">
                          <Avatar src={p?.avatar_url} initial={name.charAt(0).toUpperCase()} seed={name} className="et-activity-face" />
                          <div>
                            {p ? <Link href={`/admin/users/${p.id}`}>{name}</Link> : <b>{name}</b>}
                            <small>{p?.username ? `@${p.username}` : v.user_id ? "Signed in" : "Not signed in"}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <code className="et-activity-path">{page}</code>
                        <small>
                          {v.pages} page{v.pages === 1 ? "" : "s"} this visit
                        </small>
                      </td>
                      <td>
                        {v.country ? countryName(v.country) : "Unknown"}
                        {v.city ? <small>{v.city}</small> : null}
                      </td>
                      <td>
                        {v.device ?? "Unknown"}
                        {v.browser ? <small>{v.browser}</small> : null}
                      </td>
                      <td>
                        {view === "online" && <span className="et-activity-dot" aria-hidden="true" />}
                        {ago(v.last_seen_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="et-empty">
            {view === "online" ? `Nobody has opened a page in the last ${ONLINE_MIN} minutes.` : q ? `Nobody named "${q}" has been active.` : "No signed-in activity in the last 90 days."}
          </p>
        )}
      </section>
    </>
  );
}
