import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { OUTCOME_KINDS, outcomeReport } from "@/lib/data/outcomes";

export const metadata = { title: "Useful outcomes" };

type Props = { searchParams: Promise<{ month?: string }> };

const monthName = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export default function OutcomesPage({ searchParams }: Props) {
  return (
    <div className="et-page">
      <div className="et-page-head">
        <div>
          <h1>Useful outcomes</h1>
          <p>Etivio&apos;s main measure: verified useful things people did each month. Accepted answers, completed project milestones, reused resources and learning put into practice, each counted once.</p>
        </div>
      </div>
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Report searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Report({ searchParams }: Props) {
  await requireAdmin("tracking");
  await connection();
  const { month } = await searchParams;
  const r = await outcomeReport(month);
  const [y, m] = r.month.split("-").map(Number);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  const change = r.total - r.previous;

  return (
    <>
      <nav className="et-tabs" aria-label="Month">
        {months.map((ym) => (
          <Link key={ym} href={`/admin/outcomes?month=${ym}`} className={ym === r.month ? "is-on" : ""}>
            {monthName(ym)}
          </Link>
        ))}
      </nav>

      <section className="et-card et-outcome-hero">
        <div>
          <small>{monthName(r.month)}</small>
          <strong>{r.total}</strong>
          <span>
            useful outcomes · {change === 0 ? "same as" : change > 0 ? `+${change} on` : `${change} on`} the month before · {r.contributors} {r.contributors === 1 ? "person" : "people"}
          </span>
        </div>
        <ul>
          {OUTCOME_KINDS.map((k) => (
            <li key={k.key} title={k.hint}>
              <b>{r.byKind[k.key]}</b>
              <small>{k.label}</small>
            </li>
          ))}
        </ul>
      </section>

      <section className="et-card">
        <div className="et-card-head">
          <h2>By country</h2>
        </div>
        {r.byCountry.length ? (
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Country</th>
                  <th>Total</th>
                  {OUTCOME_KINDS.map((k) => (
                    <th key={k.key}>{k.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.byCountry.map((c) => (
                  <tr key={c.country}>
                    <td>{c.country}</td>
                    <td>
                      <b>{c.total}</b>
                    </td>
                    {OUTCOME_KINDS.map((k) => (
                      <td key={k.key}>{c.byKind[k.key]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="et-empty">No useful outcomes recorded in {monthName(r.month)} yet.</p>
        )}
      </section>

      <section className="et-card">
        <div className="et-card-head">
          <h2>Supporting signals</h2>
        </div>
        <ul className="et-outcome-support">
          {r.support.map((s) => (
            <li key={s.label}>
              <small>{s.label}</small>
              <b>{s.value}</b>
              <span>{s.hint}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
