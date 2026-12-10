import Link from "next/link";
import { ArrowLeft, Check, FileSignature, Minus } from "lucide-react";
import { PageHead } from "@/components/dash/ui";
import { Avatar } from "@/components/dash/Avatar";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Creator onboarding" };

const FILTERS = [
  { key: "open", label: "In progress" },
  { key: "done", label: "Finished" },
  { key: "all", label: "All" },
] as const;

export default async function CreatorOnboarding({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { db } = await requireAdmin("users");
  const { show } = await searchParams;
  const filter = FILTERS.find((f) => f.key === show)?.key ?? "open";

  let q = db
    .from("creator_onboarding")
    .select("user_id, role, required, expertise, years_experience, phone, profile_done_at, payout_done_at, signed_at, signed_name, agreement_version, training_done_at, completed_at, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (filter === "open") q = q.is("completed_at", null);
  if (filter === "done") q = q.not("completed_at", "is", null);
  const { data: rows } = await q;
  const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
  const { data: people } = ids.length ? await db.from("profiles").select("id, full_name, avatar_url, headline").in("id", ids) : { data: [] };
  const byId = new Map((people ?? []).map((p) => [p.id, p]));

  const tick = (at: string | null) => (at ? <Check size={15} className="et-ob-yes" aria-label="Done" /> : <Minus size={15} className="et-muted" aria-label="Not yet" />);

  return (
    <div className="et-page">
      <Link href="/admin/users/applications" className="et-back">
        <ArrowLeft size={14} />
        Applications
      </Link>
      <PageHead title="Creator onboarding" sub="Tutors and coaches setting up their accounts, and their signed agreements.">
        <div className="et-tabs">
          {FILTERS.map((f) => (
            <Link key={f.key} href={f.key === "open" ? "/admin/users/onboarding" : `/admin/users/onboarding?show=${f.key}`} className={f.key === filter ? "is-on" : ""}>
              {f.label}
            </Link>
          ))}
        </div>
      </PageHead>

      <section className="et-card">
        {rows?.length ? (
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Creator</th>
                  <th>Role</th>
                  <th>Profile</th>
                  <th>Payout</th>
                  <th>Agreement</th>
                  <th>Walkthrough</th>
                  <th>Started</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const p = byId.get(r.user_id);
                  const name = p?.full_name || "Unnamed";
                  return (
                    <tr key={`${r.user_id}-${r.role}`}>
                      <td>
                        <Link href={`/admin/users/${r.user_id}`} className="et-cell-main">
                          <Avatar src={p?.avatar_url ?? null} initial={name.charAt(0).toUpperCase()} seed={name} className="et-avatar" />
                          <span>
                            <b>{name}</b>
                            <small>{[p?.headline, r.years_experience != null ? `${r.years_experience} yrs` : null, r.phone].filter(Boolean).join(" · ") || "No details yet"}</small>
                          </span>
                        </Link>
                      </td>
                      <td style={{ textTransform: "capitalize" }}>
                        {r.role}
                        {!r.required && <small className="et-muted"> (existing)</small>}
                      </td>
                      <td>{tick(r.profile_done_at)}</td>
                      <td>{tick(r.payout_done_at)}</td>
                      <td>
                        {r.signed_at ? (
                          <Link href={`/agreement/${r.role}?user=${r.user_id}`} target="_blank" className="et-btn et-btn-ghost et-btn-sm">
                            <FileSignature size={14} /> v{r.agreement_version}
                          </Link>
                        ) : (
                          tick(null)
                        )}
                      </td>
                      <td>{tick(r.training_done_at)}</td>
                      <td>{formatDate(r.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="et-empty">{filter === "open" ? "Nobody is part-way through onboarding." : "No creators here yet."}</p>
        )}
      </section>
    </div>
  );
}
