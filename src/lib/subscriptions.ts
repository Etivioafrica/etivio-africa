// Subscription rules shared by the billing code and the pages. Pure, so each rule can be tested without Paystack.
// The plan is in docs/subscriptions-plan.md.

export type SubInterval = "month" | "year";
export type SubStatus = "pending" | "active" | "past_due" | "cancelled" | "ended";

export const INTERVALS: Record<SubInterval, { label: string; per: string }> = {
  month: { label: "Monthly", per: "month" },
  year: { label: "Yearly", per: "year" },
};

// A plan can't charge less than this (the same floor as a pay-what-you-want minimum): ₦100 in kobo.
export const MIN_PLAN_MINOR = 10_000;
// After a payment fails, the buyer keeps access this many days past the date they had paid through while Paystack retries.
export const GRACE_DAYS = 3;
const DAY = 86_400_000;

// One period after `from`. Month ends are kept: 31 January plus a month is 28 (or 29) February, not 3 March.
export function addPeriod(from: Date | string, interval: SubInterval): Date {
  const d = new Date(from);
  if (Number.isNaN(d.getTime())) throw new Error("Invalid date");
  const year = d.getUTCFullYear() + (interval === "year" ? 1 : 0);
  const month = d.getUTCMonth() + (interval === "month" ? 1 : 0);
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(d.getUTCDate(), lastDay), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()));
}

// The period a charge pays for. A renewal that lands before the current period ends continues from its end, so paying
// early never loses days; a first payment, or one made after access lapsed, starts now.
export function chargePeriod(paidThrough: string | null, chargedAt: string | Date, interval: SubInterval): { start: Date; end: Date } {
  const at = new Date(chargedAt);
  const current = paidThrough ? new Date(paidThrough) : null;
  const start = current && current.getTime() > at.getTime() ? current : at;
  return { start, end: addPeriod(start, interval) };
}

type SubState = { status: SubStatus; paid_through: string | null };

// Does this subscription give access right now? Cancelled keeps access to the end of the paid period; a failed
// payment keeps it for the grace days after that. Pending and ended never do.
export function hasAccess(sub: SubState, now = Date.now()): boolean {
  if (!sub.paid_through) return false;
  const end = Date.parse(sub.paid_through);
  if (sub.status === "active" || sub.status === "cancelled") return end > now;
  if (sub.status === "past_due") return end + GRACE_DAYS * DAY > now;
  return false;
}

// What the daily job should do with a subscription that is still marked live, or null for nothing.
//  - active but its paid period ran out with no renewal: past_due (Paystack is retrying)
//  - past_due past its grace days: ended
//  - cancelled with its paid period over: ended
export function nextStatus(sub: SubState, now = Date.now()): SubStatus | null {
  if (!sub.paid_through) return null;
  const end = Date.parse(sub.paid_through);
  if (sub.status === "active" && end <= now) return "past_due";
  if (sub.status === "past_due" && end + GRACE_DAYS * DAY <= now) return "ended";
  if (sub.status === "cancelled" && end <= now) return "ended";
  return null;
}
