import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";

export const metadata = { title: "Searches" };

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default function SearchesPage() {
  return (
    <div className="et-page">
      <div className="et-page-head">
        <div>
          <h1>Searches</h1>
          <p>What people searched for and found nothing, in the last 30 days. Use it to decide what courses, answers and posts to add.</p>
        </div>
      </div>
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Misses />
      </Suspense>
    </div>
  );
}

async function Misses() {
  const { db } = await requireAdmin("tracking");
  await connection();
  const { data } = await db.from("search_misses").select("query, user_id, created_at").gte("created_at", daysAgo(30)).order("created_at", { ascending: false }).limit(5000);

  const by = new Map<string, { query: string; count: number; people: Set<string>; last: string }>();
  for (const r of data ?? []) {
    const key = r.query.trim().toLowerCase();
    const g = by.get(key) ?? { query: r.query.trim(), count: 0, people: new Set<string>(), last: r.created_at };
    g.count += 1;
    if (r.user_id) g.people.add(r.user_id);
    by.set(key, g);
  }
  const rows = [...by.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last)).slice(0, 200);

  return (
    <section className="et-card">
      {rows.length ? (
        <div className="et-table-wrap">
          <table className="et-table">
            <thead>
              <tr>
                <th>Search</th>
                <th>Times</th>
                <th>People</th>
                <th>Last searched</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.query.toLowerCase()}>
                  <td>
                    <Link href={`/search?q=${encodeURIComponent(r.query)}`} target="_blank">
                      {r.query}
                    </Link>
                  </td>
                  <td>{r.count}</td>
                  <td>{r.people.size}</td>
                  <td>{day(r.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="et-empty">No empty searches in the last 30 days.</p>
      )}
    </section>
  );
}
