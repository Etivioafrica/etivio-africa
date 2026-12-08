import { describe, expect, it } from "vitest";
import { MAX_PREORDER_DAYS, checkDownloadLimit, checkRelease, deliverable, isRealDate, isUpcoming, lagosDate, preorderFlag, releaseDateOf, releaseInstant } from "@/lib/preorder";

// 10 Jan 2027, 12:00 in Lagos (11:00 UTC)
const NOW = new Date("2027-01-10T11:00:00Z");
const base = { current: null as string | null, hasBuyers: false, isAdmin: false, kind: "ebook", now: NOW };
const check = (date: string, over: Partial<Parameters<typeof checkRelease>[0]> = {}) => checkRelease({ ...base, date, ...over });

describe("dates", () => {
  it("reads today's date in Lagos, not UTC", () => {
    expect(lagosDate(new Date("2027-01-10T23:30:00Z"))).toBe("2027-01-11"); // 00:30 in Lagos
    expect(lagosDate(new Date("2027-01-10T22:59:00Z"))).toBe("2027-01-10");
  });
  it.each([["2027-02-30"], ["2027-13-01"], ["nope"], ["2027-1-1"], [""]])("rejects %j as a date", (d) => expect(isRealDate(d)).toBe(false));
  it("accepts a leap day only in a leap year", () => {
    expect(isRealDate("2028-02-29")).toBe(true);
    expect(isRealDate("2027-02-29")).toBe(false);
  });
  it("opens at midnight in Lagos and shows the same day back", () => {
    expect(releaseInstant("2027-01-12").toISOString()).toBe("2027-01-11T23:00:00.000Z");
    expect(releaseDateOf("2027-01-11T23:00:00.000Z")).toBe("2027-01-12");
    expect(releaseDateOf(null)).toBe("");
  });
  it("is upcoming only while the release time is in the future", () => {
    expect(isUpcoming(null)).toBe(false);
    expect(isUpcoming("2027-01-11T00:00:00Z", NOW.getTime())).toBe(true);
    expect(isUpcoming("2027-01-10T11:00:00Z", NOW.getTime())).toBe(false);
  });
});

describe("checkRelease", () => {
  it("means 'release now' when the date is empty", () => expect(check("  ")).toEqual({ releaseAt: null }));
  it("accepts tomorrow", () => expect(check("2027-01-11").releaseAt).toBe("2027-01-10T23:00:00.000Z"));
  it("rejects today and the past", () => {
    expect(check("2027-01-10").error).toMatch(/from tomorrow/);
    expect(check("2026-12-01").error).toMatch(/from tomorrow/);
  });
  it("uses Lagos time for 'today': just after midnight in Lagos, the 11th is already today", () => {
    expect(check("2027-01-11", { now: new Date("2027-01-10T23:30:00Z") }).error).toBeDefined();
    expect(check("2027-01-12", { now: new Date("2027-01-10T23:30:00Z") }).error).toBeUndefined();
  });
  it("allows exactly 180 days ahead and refuses 181", () => {
    const day = (n: number) => new Date(Date.UTC(2027, 0, 10 + n)).toISOString().slice(0, 10);
    expect(check(day(MAX_PREORDER_DAYS)).error).toBeUndefined();
    expect(check(day(MAX_PREORDER_DAYS + 1)).error).toMatch(/180 days/);
  });
  it("rejects impossible dates", () => expect(check("2027-02-30").error).toMatch(/real release date/));
  it("never allows a bundle", () => expect(check("2027-02-01", { kind: "bundle" }).error).toMatch(/bundle/));
  it("treats re-saving the same stored date as no change, even once it's today or past", () => {
    const stored = releaseInstant("2027-01-09").toISOString();
    expect(check("2027-01-09", { current: stored, hasBuyers: true })).toEqual({ releaseAt: stored });
  });
  it("won't turn a product people already own into a pre-order", () => {
    expect(check("2027-02-01", { hasBuyers: true }).error).toMatch(/already own/);
  });
  it("stops a seller pushing a date later once people pre-ordered, but lets them bring it earlier", () => {
    const stored = releaseInstant("2027-02-01").toISOString();
    expect(check("2027-03-01", { current: stored, hasBuyers: true }).error).toMatch(/can't be pushed later/);
    expect(check("2027-01-20", { current: stored, hasBuyers: true }).error).toBeUndefined();
  });
  it("lets an admin push the date later", () => {
    const stored = releaseInstant("2027-02-01").toISOString();
    expect(check("2027-03-01", { current: stored, hasBuyers: true, isAdmin: true }).error).toBeUndefined();
  });
  it("lets a seller with no buyers change the date freely", () => {
    const stored = releaseInstant("2027-02-01").toISOString();
    expect(check("2027-03-01", { current: stored }).error).toBeUndefined();
  });
  it("lets the seller clear the date (release now)", () => expect(check("", { current: "2027-02-01T00:00:00Z", hasBuyers: true })).toEqual({ releaseAt: null }));
});

describe("checkDownloadLimit", () => {
  it("means no limit when empty", () => expect(checkDownloadLimit(" ")).toEqual({ limit: null }));
  it.each([["1", 1], ["50", 50], [" 7 ", 7]])("accepts %j", (raw, n) => expect(checkDownloadLimit(raw)).toEqual({ limit: n }));
  it.each([["0"], ["51"], ["-3"], ["2.5"], ["1e1"], ["abc"], ["99999999999999999999"]])("rejects %j", (raw) => expect(checkDownloadLimit(raw).error).toMatch(/1 to 50/));
});

describe("deliverable", () => {
  const past = "2020-01-01T00:00:00Z";
  it("is fine without a release date", () => expect(deliverable({ releaseAt: null, kind: "ebook", files: 0 })).toBe(true));
  it("is not fine when released with no files", () => expect(deliverable({ releaseAt: past, kind: "ebook", files: 0 })).toBe(false));
  it("is fine when released with files, for bundles, or while still upcoming", () => {
    expect(deliverable({ releaseAt: past, kind: "ebook", files: 1 })).toBe(true);
    expect(deliverable({ releaseAt: past, kind: "bundle", files: 0 })).toBe(true);
    expect(deliverable({ releaseAt: "2999-01-01T00:00:00Z", kind: "ebook", files: 0 })).toBe(true);
  });
});

describe("preorderFlag", () => {
  const now = NOW.getTime();
  const future = "2027-02-01T00:00:00Z";
  const past = "2027-01-01T00:00:00Z";
  const flag = (over: Partial<Parameters<typeof preorderFlag>[0]> = {}) => preorderFlag({ releaseAt: future, kind: "ebook", files: 0, buyers: 0, ...over }, now);
  it("shows nothing for a product with no release date", () => expect(flag({ releaseAt: null })).toBeNull());
  it("marks a product still waiting for its date as upcoming, with or without files", () => {
    expect(flag()).toMatchObject({ state: "upcoming" });
    expect(flag({ files: 2, buyers: 5 })).toMatchObject({ state: "upcoming" });
  });
  it("marks a released product with buyers and no files as overdue", () => expect(flag({ releaseAt: past, buyers: 3 })).toMatchObject({ state: "overdue" }));
  it("shows nothing once files are there, or when nobody is waiting", () => {
    expect(flag({ releaseAt: past, files: 1, buyers: 3 })).toBeNull();
    expect(flag({ releaseAt: past, buyers: 0 })).toBeNull();
  });
  it("never flags a bundle", () => expect(flag({ kind: "bundle" })).toBeNull());
});
