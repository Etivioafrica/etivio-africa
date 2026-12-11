import { describe, expect, it } from "vitest";
import { GRACE_DAYS, addPeriod, chargePeriod, hasAccess, nextStatus } from "@/lib/subscriptions";

const DAY = 86_400_000;
const NOW = Date.parse("2027-03-10T12:00:00Z");
const at = (days: number) => new Date(NOW + days * DAY).toISOString();
const iso = (d: Date) => d.toISOString();

describe("addPeriod", () => {
  it("adds a month", () => expect(iso(addPeriod("2027-03-10T12:00:00Z", "month"))).toBe("2027-04-10T12:00:00.000Z"));
  it("adds a year", () => expect(iso(addPeriod("2027-03-10T12:00:00Z", "year"))).toBe("2028-03-10T12:00:00.000Z"));
  it("keeps month ends: 31 January + 1 month is the last day of February", () => {
    expect(iso(addPeriod("2027-01-31T08:00:00Z", "month"))).toBe("2027-02-28T08:00:00.000Z");
    expect(iso(addPeriod("2028-01-31T08:00:00Z", "month"))).toBe("2028-02-29T08:00:00.000Z");
  });
  it("30 April + 1 month stays in May", () => expect(iso(addPeriod("2027-04-30T08:00:00Z", "month"))).toBe("2027-05-30T08:00:00.000Z"));
  it("rolls over the year end", () => expect(iso(addPeriod("2027-12-15T08:00:00Z", "month"))).toBe("2028-01-15T08:00:00.000Z"));
  it("29 February + 1 year is 28 February", () => expect(iso(addPeriod("2028-02-29T08:00:00Z", "year"))).toBe("2029-02-28T08:00:00.000Z"));
  it("refuses a bad date", () => expect(() => addPeriod("nope", "month")).toThrow());
});

describe("chargePeriod", () => {
  it("a first payment starts now", () => {
    const p = chargePeriod(null, at(0), "month");
    expect([iso(p.start), iso(p.end)]).toEqual([at(0), "2027-04-10T12:00:00.000Z"]);
  });
  it("an on-time renewal continues from the end of the current period, so no days are lost", () => {
    const p = chargePeriod(at(2), at(0), "month");
    expect(iso(p.start)).toBe(at(2));
    expect(iso(p.end)).toBe(iso(addPeriod(at(2), "month")));
  });
  it("a payment after access lapsed starts from the payment, not the old end", () => {
    const p = chargePeriod(at(-20), at(0), "month");
    expect(iso(p.start)).toBe(at(0));
  });
});

describe("hasAccess", () => {
  const sub = (status: string, days: number | null) => ({ status: status as never, paid_through: days === null ? null : at(days) });
  it("an active subscription has access until its paid period ends", () => {
    expect(hasAccess(sub("active", 5), NOW)).toBe(true);
    expect(hasAccess(sub("active", -1), NOW)).toBe(false);
  });
  it("a cancelled one keeps access to the end of what was paid", () => {
    expect(hasAccess(sub("cancelled", 5), NOW)).toBe(true);
    expect(hasAccess(sub("cancelled", -1), NOW)).toBe(false);
  });
  it("a failed payment keeps access for the grace days, then not", () => {
    expect(hasAccess(sub("past_due", -(GRACE_DAYS - 1)), NOW)).toBe(true);
    expect(hasAccess(sub("past_due", -(GRACE_DAYS + 1)), NOW)).toBe(false);
  });
  it("pending and ended never give access, and nothing paid means none", () => {
    expect(hasAccess(sub("pending", 5), NOW)).toBe(false);
    expect(hasAccess(sub("ended", 5), NOW)).toBe(false);
    expect(hasAccess(sub("active", null), NOW)).toBe(false);
  });
});

describe("nextStatus", () => {
  const sub = (status: string, days: number | null) => ({ status: status as never, paid_through: days === null ? null : at(days) });
  it("leaves a paid-up active subscription alone", () => expect(nextStatus(sub("active", 3), NOW)).toBeNull());
  it("an active one whose period ran out becomes past due", () => expect(nextStatus(sub("active", -1), NOW)).toBe("past_due"));
  it("a past-due one still inside the grace days is left alone", () => expect(nextStatus(sub("past_due", -1), NOW)).toBeNull());
  it("a past-due one past the grace days ends", () => expect(nextStatus(sub("past_due", -(GRACE_DAYS + 1)), NOW)).toBe("ended"));
  it("a cancelled one ends when its paid period is over, not before", () => {
    expect(nextStatus(sub("cancelled", 2), NOW)).toBeNull();
    expect(nextStatus(sub("cancelled", -1), NOW)).toBe("ended");
  });
  it("does nothing for pending, ended, or nothing paid", () => {
    expect(nextStatus(sub("pending", -5), NOW)).toBeNull();
    expect(nextStatus(sub("ended", -5), NOW)).toBeNull();
    expect(nextStatus(sub("active", null), NOW)).toBeNull();
  });
});
