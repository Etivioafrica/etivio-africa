import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Tag, TicketPercent, TrendingDown } from "lucide-react";
import { Stat } from "@/components/dash/ui";
import { getCurrentUser } from "@/lib/auth";
import { canTeach } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { couponLabel, couponState, type CouponRow } from "@/lib/data/coupons";
import { compactMoney, formatDate, formatMoney } from "@/lib/format";

export const metadata = { title: "Coupons" };

// A tutor's own discount codes. They only ever work on this tutor's courses and products.
export default async function TutorCoupons() {
  const user = await getCurrentUser();
  if (!canTeach(user.roles)) redirect("/teach");
  const db = createAdminClient();
  const { data: coupons } = await db.from("coupons").select("*").eq("owner_id", user.id).order("created_at", { ascending: false });
  const rows0 = (coupons ?? []) as (CouponRow & { created_at: string })[];
  const { data: uses } = rows0.length ? await db.from("coupon_redemptions").select("coupon_id, discount_minor").in("coupon_id", rows0.map((c) => c.id)) : { data: [] };
  const stats = new Map<string, { uses: number; off: number }>();
  for (const u of uses ?? []) {
    const s = stats.get(u.coupon_id) ?? { uses: 0, off: 0 };
    s.uses += 1;
    s.off += u.discount_minor;
    stats.set(u.coupon_id, s);
  }
  const rows = rows0.map((c) => {
    const s = stats.get(c.id) ?? { uses: 0, off: 0 };
    return { ...c, ...s, state: couponState(c, s.uses) };
  });
  const scope = (r: CouponRow) =>
    r.applies_to === "all" ? "Everything I sell" : r.applies_to === "courses" ? "All my courses" : r.applies_to === "products" ? "All my products" : `${r.course_ids.length + r.product_ids.length} chosen`;

  return (
    <div className="et-page">
      <div className="et-page-head">
        <div>
          <h1>Coupons</h1>
          <p>Discount codes for your own courses and products. Share one with a class, a partner, or a single student.</p>
        </div>
        <Link href="/teach/coupons/new" className="et-btn et-btn-primary">
          <Plus size={15} /> New coupon
        </Link>
      </div>
      <div className="et-stats">
        <Stat label="Active coupons" value={rows.filter((r) => r.state.label === "Active").length} icon={Tag} />
        <Stat label="Times used" value={(uses ?? []).length} icon={TicketPercent} />
        <Stat label="Discount given" value={compactMoney((uses ?? []).reduce((n, u) => n + u.discount_minor, 0))} icon={TrendingDown} hint="Taken off paid orders" />
      </div>
      <section className="et-card">
        {rows.length ? (
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Discount</th>
                  <th>Applies to</th>
                  <th className="et-hide-sm">For</th>
                  <th>Used</th>
                  <th className="et-hide-sm">Ends</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/teach/coupons/${r.id}`} className="et-cp-code-cell">
                        {r.code}
                      </Link>
                      {r.description && <small style={{ display: "block", color: "var(--a-muted)" }}>{r.description}</small>}
                    </td>
                    <td>
                      <b>{couponLabel(r)}</b>
                    </td>
                    <td>{scope(r)}</td>
                    <td className="et-hide-sm">{r.emails.length ? `${r.emails.length} ${r.emails.length === 1 ? "person" : "people"}` : "Anyone"}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {r.uses}
                      {r.max_uses ? ` / ${r.max_uses}` : ""}
                      {r.off > 0 && <small style={{ display: "block", color: "var(--a-muted)" }}>{formatMoney(r.off)} off</small>}
                    </td>
                    <td className="et-hide-sm" style={{ whiteSpace: "nowrap" }}>
                      {r.ends_at ? formatDate(r.ends_at) : "Never"}
                    </td>
                    <td>
                      <span className={`et-status et-status-${r.state.key === "published" ? "green" : r.state.key === "pending" ? "amber" : "grey"}`}>{r.state.label}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="et-cp-empty">
            <span>
              <Tag size={20} />
            </span>
            <b>No coupons yet</b>
            <p>Make a code like CLASS20 for your students, or one only certain people can use.</p>
            <Link href="/teach/coupons/new" className="et-btn et-btn-primary">
              <Plus size={15} /> New coupon
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
