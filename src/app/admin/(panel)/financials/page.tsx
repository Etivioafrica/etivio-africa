import Link from "next/link";
import { ArrowDownRight, Banknote, Building2, HandCoins, Wallet } from "lucide-react";
import { PageHead, Stat, Status } from "@/components/dash/ui";
import { BarChart } from "@/components/dash/BarChart";
import { requireAdmin } from "@/lib/admin";
import { monthLabel } from "@/lib/data/admin";
import { compactMoney, formatMoney } from "@/lib/format";

export const metadata = { title: "Finance analytics" };

export default async function Financials() {
  const { db } = await requireAdmin("financials");
  const [{ data: monthly }, { data: balances }, { data: totals }, { data: recent }, { data: settings }] = await Promise.all([
    db.rpc("admin_monthly_revenue", { p_months: 12 }),
    db.rpc("admin_instructor_balances"),
    db.from("payments").select("amount_minor, platform_fee_minor, instructor_share_minor, status"),
        db
      .from("payments")
      .select("id, amount_minor, currency, status, provider, reference, paid_at, created_at, buyer:profiles!payments_user_id_fkey(full_name), course:courses(title), product:products(title)")
      .order("created_at", { ascending: false })
      .limit(8),
    db.from("platform_settings").select("commission_percent").single(),
  ]);

  const ok = (totals ?? []).filter((p) => p.status === "success");
  const gross = ok.reduce((n, p) => n + p.amount_minor, 0);
  const platform = ok.reduce((n, p) => n + p.platform_fee_minor, 0);
  const instructorEarned = ok.reduce((n, p) => n + p.instructor_share_minor, 0);
  const refunded = (totals ?? []).filter((p) => p.status === "refunded").reduce((n, p) => n + p.amount_minor, 0);
  const owed = (balances ?? []).reduce((n, b) => n + Math.max(0, b.earned_minor - b.paid_minor), 0);
  const months = monthly ?? [];
  const thisMonth = months.at(-1)?.gross_minor ?? 0;

  return (
    <div className="et-page">
      <PageHead title="Finance analytics" sub={`Course sales and the platform's ${Number(settings?.commission_percent ?? 20)}% commission.`}>
        <Link href="/admin/financials/payments" className="et-btn et-btn-ghost">
          All payments
        </Link>
      </PageHead>

      <div className="et-stats" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))" }}>
        <Stat label="Gross revenue" value={compactMoney(gross)} icon={Wallet} />
        <Stat label="This month" value={compactMoney(thisMonth)} icon={Banknote} />
        <Stat label="Platform earnings" value={compactMoney(platform)} icon={Building2} />
        <Stat label="Owed to instructors" value={compactMoney(owed)} icon={HandCoins} />
        <Stat label="Refunded" value={compactMoney(refunded)} icon={ArrowDownRight} />
      </div>

      <section className="et-card">
        <div className="et-card-head">
          <h2>Gross revenue by month</h2>
          <span className="et-muted" style={{ fontSize: 12.5 }}>
            Instructors earned {formatMoney(instructorEarned)} in total
          </span>
        </div>
        <BarChart
          data={months.map((m) => ({
            label: monthLabel(m.month),
            value: m.gross_minor,
            tip: `${monthLabel(m.month)}: ${formatMoney(m.gross_minor)} from ${m.sales} ${m.sales === 1 ? "sale" : "sales"} (platform ${formatMoney(m.platform_minor)})`,
          }))}
          format={compactMoney}
          height={200}
        />
      </section>

      <section className="et-card">
        <div className="et-card-head">
          <h2>Recent payments</h2>
          <Link href="/admin/financials/payments">See all</Link>
        </div>
        {recent?.length ? (
          <table className="et-table">
            <tbody>
              {recent.map((p) => (
                <tr key={p.id}>
                  <td>
                    <b>{p.buyer?.full_name || "Unknown buyer"}</b>
                    <small>{p.course?.title ?? p.product?.title ?? "Sale"}</small>
                  </td>
                  <td className="et-money et-td-right">{formatMoney(p.amount_minor, p.currency)}</td>
                  <td>
                    <Status value={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="et-empty">No payments yet. Paystack checkout isn&apos;t live yet; record bank transfers under All payments.</p>
        )}
      </section>
    </div>
  );
}
