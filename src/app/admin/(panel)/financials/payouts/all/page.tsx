import Link from "next/link";
import { PageHead } from "@/components/dash/ui";
import { PayoutList, type PayoutFilters } from "../PayoutList";

export const metadata = { title: "All payouts" };

const STATUSES = [
  { value: "requests", label: "Waiting" },
  { value: "failed", label: "Failed" },
  { value: "paid", label: "Paid" },
  { value: "cancelled", label: "Cancelled" },
];

export default async function AllPayouts({ searchParams }: { searchParams: Promise<PayoutFilters> }) {
  const f = await searchParams;
  const qs = (status?: string) => {
    const p = new URLSearchParams(Object.entries({ ...f, status }).filter((e): e is [string, string] => !!e[1]));
    return `/admin/financials/payouts/all${p.size ? `?${p}` : ""}`;
  };
  return (
    <div className="et-page">
      <PageHead title="All payouts" sub="Every payout, with filters for status, method, source and date." />
      <section className="et-card">
        <div className="et-filters">
          <div className="et-tabs">
            <Link href={qs()} className={!f.status ? "is-on" : ""}>
              All
            </Link>
            {STATUSES.map((s) => (
              <Link key={s.value} href={qs(s.value)} className={f.status === s.value ? "is-on" : ""}>
                {s.label}
              </Link>
            ))}
          </div>
          <form action="/admin/financials/payouts/all" style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
            {f.status && <input type="hidden" name="status" value={f.status} />}
            {f.tutor && <input type="hidden" name="tutor" value={f.tutor} />}
            <select name="method" defaultValue={f.method ?? ""} className="et-input" aria-label="Method">
              <option value="">Any method</option>
              <option value="paystack">Paystack</option>
              <option value="manual">Bank transfer</option>
            </select>
            <select name="source" defaultValue={f.source ?? ""} className="et-input" aria-label="Source">
              <option value="">Any source</option>
              <option value="tutor">Tutor request</option>
              <option value="admin">Admin</option>
            </select>
            <input type="date" name="from" defaultValue={f.from} className="et-input" aria-label="From" />
            <input type="date" name="to" defaultValue={f.to} className="et-input" aria-label="To" />
            <button type="submit" className="et-btn et-btn-ghost">
              Filter
            </button>
          </form>
        </div>
        <PayoutList view="all" filters={f} />
      </section>
    </div>
  );
}
