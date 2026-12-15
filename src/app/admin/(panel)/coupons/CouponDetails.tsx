import { couponLabel, type CouponRow } from "@/lib/data/coupons";
import { formatDateTime, formatMoney } from "@/lib/format";

// A coupon's settings, read-only. Coupons can't be edited once they're created (orders and uses point at the terms they
// were made with), so the page shows what was set and offers Delete, or Switch off for one that has been used.
export function CouponDetails({ coupon, mine = false }: { coupon: CouponRow; mine?: boolean }) {
  const owner = mine ? "my" : "Etivio's";
  const scope =
    coupon.applies_to === "all"
      ? mine
        ? "Everything I sell"
        : "Everything on Etivio"
      : coupon.applies_to === "courses"
        ? `All ${owner} courses`
        : coupon.applies_to === "products"
          ? `All ${owner} products`
          : `${coupon.course_ids.length + coupon.product_ids.length} chosen item${coupon.course_ids.length + coupon.product_ids.length === 1 ? "" : "s"}`;
  const rows: [string, string][] = [
    ["Discount", couponLabel(coupon)],
    ["Applies to", scope],
    ["Who can use it", coupon.emails.length ? `${coupon.emails.length} ${coupon.emails.length === 1 ? "person" : "people"}: ${coupon.emails.join(", ")}` : "Anyone"],
    ["Total uses allowed", coupon.max_uses ? String(coupon.max_uses) : "No limit"],
    ["Uses per person", coupon.per_person ? String(coupon.per_person) : "No limit"],
    ["Minimum order", coupon.min_order_minor ? formatMoney(coupon.min_order_minor, coupon.currency) : "None"],
    ["Starts", coupon.starts_at ? formatDateTime(coupon.starts_at) : "Straight away"],
    ["Ends", coupon.ends_at ? formatDateTime(coupon.ends_at) : "Never"],
    ["Status", coupon.active ? "On" : "Switched off"],
  ];
  if (coupon.description) rows.unshift(["Note", coupon.description]);
  return (
    <section className="et-card">
      <div className="et-card-head">
        <h2>Coupon details</h2>
        <span className="et-muted" style={{ fontSize: 12.5 }}>Can&apos;t be edited after it&apos;s created</span>
      </div>
      <dl className="et-card-pad" style={{ display: "grid", gridTemplateColumns: "minmax(120px, 200px) minmax(0, 1fr)", gap: "10px 16px", margin: 0 }}>
        {rows.map(([k, v]) => (
          <div key={k} style={{ display: "contents" }}>
            <dt className="et-muted">{k}</dt>
            <dd style={{ margin: 0, overflowWrap: "anywhere" }}>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
