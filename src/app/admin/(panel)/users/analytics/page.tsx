import Link from "next/link";
import { Globe2, HelpCircle, MapPin, UserPlus } from "lucide-react";
import { PageHead, StatStrip } from "@/components/dash/ui";
import { requireAdmin } from "@/lib/admin";
import { countryName } from "@/lib/countries";

export const metadata = { title: "User analytics" };

const RANGES = [
  { key: "7", label: "7 days" },
  { key: "30", label: "30 days" },
  { key: "90", label: "90 days" },
  { key: "365", label: "1 year" },
  { key: "all", label: "All time" },
];

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "0%");

// Signups by country: where accounts were created from, how many stay active and how many pay.
// Country is saved once at signup from the visitor's IP location (older accounts: their first tracked visit).
export default async function UserAnalytics({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { db } = await requireAdmin("users");
  const sp = await searchParams;
  const range = RANGES.find((r) => r.key === sp.range)?.key ?? "30";
  const since = range === "all" ? null : new Date(Date.now() - Number(range) * 864e5).toISOString();
  const { data, error } = await db.rpc("admin_signups_by_country", { p_since: since });
  if (error) console.error("admin_signups_by_country", error.message);
  const rows = (data ?? []).map((r) => ({ ...r, signups: Number(r.signups), active_30d: Number(r.active_30d), paying: Number(r.paying) }));
  const total = rows.reduce((n, r) => n + r.signups, 0);
  const known = rows.filter((r) => r.country !== "??");
  const unknown = rows.find((r) => r.country === "??")?.signups ?? 0;
  const top = known[0];
  const max = Math.max(1, ...rows.map((r) => r.signups));
  const rangeLabel = RANGES.find((r) => r.key === range)!.label.toLowerCase();

  return (
    <div className="et-page">
      <PageHead title="User analytics" sub="Where people sign up from, how many stay active, and how many pay." />

      <StatStrip
        items={[
          { label: range === "all" ? "Signups, all time" : `Signups, last ${rangeLabel}`, value: total, icon: UserPlus },
          { label: "Countries", value: known.length, icon: Globe2 },
          { label: "Top country", value: top ? countryName(top.country) : "None yet", icon: MapPin, hint: top ? `${top.signups} signups · ${pct(top.signups, total)}` : undefined },
          { label: "Country unknown", value: unknown, icon: HelpCircle, hint: "Signed up before tracking, or location unavailable" },
        ]}
      />

      <section className="et-card">
        <div className="et-filters">
          <div className="et-tabs">
            {RANGES.map((r) => (
              <Link key={r.key} href={`/admin/users/analytics?range=${r.key}`} className={r.key === range ? "is-on" : ""}>
                {r.label}
              </Link>
            ))}
          </div>
        </div>
        {rows.length ? (
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Country</th>
                  <th className="et-th-right">Signups</th>
                  <th style={{ width: "34%" }}>Share</th>
                  <th className="et-th-right">Active in last 30 days</th>
                  <th className="et-th-right">Paying</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.country}>
                    <td>
                      <Link href={`/admin/users?country=${encodeURIComponent(r.country)}`}>
                        <b>{countryName(r.country === "??" ? null : r.country)}</b>
                      </Link>
                    </td>
                    <td className="et-td-right">{r.signups}</td>
                    <td>
                      <div className="et-ua-bar" title={pct(r.signups, total)}>
                        <span style={{ width: `${(r.signups / max) * 100}%` }} />
                        <small>{pct(r.signups, total)}</small>
                      </div>
                    </td>
                    <td className="et-td-right">
                      {r.active_30d} <small className="et-muted">{pct(r.active_30d, r.signups)}</small>
                    </td>
                    <td className="et-td-right">
                      {r.paying} <small className="et-muted">{pct(r.paying, r.signups)}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="et-empty">{error ? "Couldn't load signups. Try again in a minute; if it keeps happening, check the server log." : "No signups in this period."}</p>
        )}
      </section>
    </div>
  );
}
