import { CircleCheck, Clock, HandCoins, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { PageHead, Stat, Status } from "@/components/dash/ui";
import { requireAdmin } from "@/lib/admin";
import { compactMoney, formatMoney } from "@/lib/format";
import { PayoutForm } from "../PayoutForm";

export const metadata = { title: "Payouts overview" };

export default async function Payouts() {
  const { db } = await requireAdmin("financials");
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const [{ data: balances }, { data: open }, { data: paidMonth }, { data: accounts }] = await Promise.all([
    db.rpc("admin_instructor_balances"),
    db.from("payouts").select("amount_minor, failed_at").eq("status", "pending"),
    db.from("payouts").select("amount_minor").eq("status", "paid").gte("paid_at", monthStart),
    db.from("payout_accounts").select("user_id, bank_name, account_number, account_name, verified_at"),
  ]);
  // Where each tutor gets paid, shown next to their balance.
  const accountBy = new Map((accounts ?? []).map((a) => [a.user_id, a]));
  const owed = (balances ?? []).reduce((n, b) => n + Math.max(0, b.earned_minor - b.paid_minor), 0);
  const waiting = (open ?? []).filter((p) => !p.failed_at);
  const failed = (open ?? []).filter((p) => p.failed_at);
  const sum = (rows: { amount_minor: number }[]) => rows.reduce((n, p) => n + p.amount_minor, 0);

  return (
    <div className="et-page">
      <PageHead title="Payouts overview" sub="What each instructor is owed, and where payouts stand.">
        {failed.length > 0 && (
          <Link href="/admin/financials/payouts/failed" className="et-btn et-btn-ghost">
            {failed.length} failed
          </Link>
        )}
        <Link href="/admin/financials/payouts/requests" className="et-btn et-btn-primary">
          Requests ({waiting.length})
        </Link>
      </PageHead>

      <div className="et-stats" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))" }}>
        <Stat label="Owed to instructors" value={compactMoney(owed)} icon={HandCoins} />
        <Stat label={`Waiting (${waiting.length})`} value={compactMoney(sum(waiting))} icon={Clock} />
        <Stat label={`Failed (${failed.length})`} value={compactMoney(sum(failed))} icon={TriangleAlert} />
        <Stat label="Paid this month" value={compactMoney(sum(paidMonth ?? []))} icon={CircleCheck} />
      </div>

      <section className="et-card">
        <div className="et-card-head">
          <h2>Instructor balances</h2>
        </div>
        {balances?.length ? (
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Instructor</th>
                  <th className="et-th-right">Sales</th>
                  <th className="et-th-right">Earned</th>
                  <th className="et-th-right">Paid out</th>
                  <th className="et-th-right">Scheduled</th>
                  <th className="et-th-right">Owed</th>
                  <th>Pays to</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {balances.map((b) => {
                  const due = b.earned_minor - b.paid_minor;
                  return (
                    <tr key={b.instructor_id}>
                      <td>
                        <Link href={`/admin/users/${b.instructor_id}`}>
                          <b>{b.full_name || "Unnamed"}</b>
                        </Link>
                      </td>
                      <td className="et-td-right">{b.sales}</td>
                      <td className="et-td-right et-money">{formatMoney(b.earned_minor)}</td>
                      <td className="et-td-right">{formatMoney(b.paid_minor)}</td>
                      <td className="et-td-right">{formatMoney(b.pending_minor)}</td>
                      <td className="et-td-right et-money">{formatMoney(Math.max(0, due))}</td>
                      <td>
                        {accountBy.get(b.instructor_id) ? (
                          <small>
                            {accountBy.get(b.instructor_id)!.account_name}
                            <br />
                            <span className="et-muted">
                              {accountBy.get(b.instructor_id)!.bank_name} · ••••{accountBy.get(b.instructor_id)!.account_number.slice(-4)}
                              {accountBy.get(b.instructor_id)!.verified_at ? " · verified" : " · not verified"}
                            </span>
                          </small>
                        ) : (
                          <span className="et-tag">No account</span>
                        )}
                      </td>
                      <td className="et-td-right">
                        <Link href={`/admin/financials/payouts/all?tutor=${b.instructor_id}`} className="et-btn et-btn-ghost et-btn-sm">
                          History
                        </Link>
                        <PayoutForm instructorId={b.instructor_id} owedNaira={Math.max(0, due - b.pending_minor) / 100} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="et-empty">No instructor sales yet.</p>
        )}
      </section>

    </div>
  );
}
