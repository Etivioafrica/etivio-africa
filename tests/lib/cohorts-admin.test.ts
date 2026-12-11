import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { checkCohort, closeCohort, listCohorts, saveCohort } from "@/lib/data/cohorts-admin";
import { createAdminClient } from "@/lib/supabase/admin";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-01T10:00:00Z");
const soon = new Date(NOW + 30 * DAY).toISOString();
const ME = { id: "t1", isAdmin: false };
const ADMIN = { id: "a1", isAdmin: true };
const target = { type: "course" as const, id: "course-1" };
const mockDb = (db: ReturnType<typeof fakeClient>) => vi.mocked(createAdminClient).mockReturnValue(db as never);
beforeEach(() => vi.mocked(createAdminClient).mockReset());

describe("checkCohort", () => {
  const ok = (over = {}, taken = 0) => checkCohort({ name: "March cohort", startsAt: soon, seatLimit: 25, ...over }, taken, NOW);
  it("accepts a good intake and tidies it", () => expect(ok({ name: "  March cohort  ", seatLimit: "25" }).value).toEqual({ name: "March cohort", startsAt: soon, seatLimit: 25 }));
  it("needs a name, not too long", () => {
    expect(ok({ name: "   " }).error).toMatch(/name/);
    expect(ok({ name: "x".repeat(81) }).error).toMatch(/80/);
  });
  it.each(["0", "-3", "2.5", "abc", ""])("refuses %j seats", (seats) => expect(ok({ seatLimit: seats }).error).toMatch(/whole number/));
  it("caps the seats", () => expect(ok({ seatLimit: 10_001 }).error).toMatch(/at most/));
  it("won't go below the seats already taken", () => {
    expect(ok({ seatLimit: 3 }, 5).error).toMatch(/5 seats are already taken/);
    expect(ok({ seatLimit: 5 }, 5).error).toBeUndefined();
    expect(ok({ seatLimit: 0 + 1 }, 1).error).toBeUndefined();
  });
  it("needs a start date in the future", () => {
    expect(ok({ startsAt: "" }).error).toMatch(/start date/);
    expect(ok({ startsAt: "not a date" }).error).toMatch(/start date/);
    expect(ok({ startsAt: new Date(NOW - DAY).toISOString() }).error).toMatch(/future/);
  });
});

describe("saveCohort", () => {
  const course = (over = {}) => ({ data: { instructor_id: "t1", price_minor: 500_000, ...over } });
  const input = (over = {}) => ({ target, name: "March", startsAt: new Date(Date.now() + 30 * DAY).toISOString(), seatLimit: 20, ...over });

  it("opens an intake on your own course", async () => {
    const db = fakeClient({ courses: [course()], cohorts: [{ data: null }] });
    mockDb(db);
    expect(await saveCohort(ME, input())).toEqual({ ok: "Intake opened for sale." });
    expect(db.argsOf("cohorts", "insert")[0][0]).toMatchObject({ course_id: "course-1", name: "March", seat_limit: 20, created_by: "t1" });
  });
  it("puts a product's intake on product_id", async () => {
    const db = fakeClient({ products: [{ data: { creator_id: "t1", price_minor: 500_000, kind: "ebook" } }], cohorts: [{ data: null }] });
    mockDb(db);
    await saveCohort(ME, input({ target: { type: "product", id: "p1" } }));
    expect(db.argsOf("cohorts", "insert")[0][0]).toMatchObject({ product_id: "p1" });
    expect(db.argsOf("cohorts", "insert")[0][0]).not.toHaveProperty("course_id");
  });
  it("won't let someone else's seller change it, but a super admin can", async () => {
    mockDb(fakeClient({ courses: [course({ instructor_id: "someone-else" })] }));
    expect((await saveCohort(ME, input())).error).toMatch(/your own/);
    const db = fakeClient({ courses: [course({ instructor_id: "someone-else" })], cohorts: [{ data: null }] });
    mockDb(db);
    expect((await saveCohort(ADMIN, input())).ok).toBeDefined();
  });
  it("refuses a free item and a bundle", async () => {
    mockDb(fakeClient({ courses: [course({ price_minor: 0 })] }));
    expect((await saveCohort(ME, input())).error).toMatch(/paid/);
    mockDb(fakeClient({ products: [{ data: { creator_id: "t1", price_minor: 500_000, kind: "bundle" } }] }));
    expect((await saveCohort(ME, input({ target: { type: "product", id: "b1" } }))).error).toMatch(/bundle/);
  });
  it("says so when the item already has an open intake", async () => {
    const db = fakeClient({ courses: [course()], cohorts: [{ error: { code: "23505" } }] });
    mockDb(db);
    expect((await saveCohort(ME, input())).error).toMatch(/already has an open intake/);
  });
  it("won't edit a closed intake, or one that belongs to another item", async () => {
    mockDb(fakeClient({ courses: [course()], cohorts: [{ data: { id: "c1", course_id: "course-1", product_id: null, status: "closed" } }] }, { cohort_seats_taken: { data: 0 } }));
    expect((await saveCohort(ME, input({ id: "c1" }))).error).toMatch(/closed/);
    mockDb(fakeClient({ courses: [course()], cohorts: [{ data: { id: "c1", course_id: "other", product_id: null, status: "open" } }] }, { cohort_seats_taken: { data: 0 } }));
    expect((await saveCohort(ME, input({ id: "c1" }))).error).toMatch(/no longer exists/);
  });
  it("won't cut the seats below what's taken when editing", async () => {
    mockDb(fakeClient({ courses: [course()] }, { cohort_seats_taken: { data: 12 } }));
    expect((await saveCohort(ME, input({ id: "c1", seatLimit: 10 }))).error).toMatch(/12 seats are already taken/);
  });
});

describe("closeCohort", () => {
  it("closes your own intake", async () => {
    const db = fakeClient({ cohorts: [{ data: { id: "c1", course_id: "course-1", product_id: null } }], courses: [{ data: { instructor_id: "t1", price_minor: 1 } }] });
    mockDb(db);
    expect((await closeCohort(ME, "c1")).ok).toMatch(/closed/);
    expect(db.argsOf("cohorts", "update")[0][0]).toEqual({ status: "closed" });
  });
  it("refuses someone else's", async () => {
    const db = fakeClient({ cohorts: [{ data: { id: "c1", course_id: "course-1", product_id: null } }], courses: [{ data: { instructor_id: "other", price_minor: 1 } }] });
    mockDb(db);
    expect((await closeCohort(ME, "c1")).error).toMatch(/your own/);
    expect(db.did("cohorts", "update")).toBe(false);
  });
});

describe("listCohorts", () => {
  it("shows nothing to someone who doesn't own the item", async () => {
    mockDb(fakeClient({ courses: [{ data: { instructor_id: "other", price_minor: 1 } }] }));
    expect(await listCohorts(ME, target)).toEqual([]);
  });
  it("counts paid seats, live holds and the waitlist separately", async () => {
    const future = new Date(Date.now() + DAY).toISOString();
    const past = new Date(Date.now() - DAY).toISOString();
    mockDb(
      fakeClient({
        courses: [{ data: { instructor_id: "t1", price_minor: 1 } }],
        cohorts: [{ data: [{ id: "c1", name: "March", starts_at: future, seat_limit: 10, status: "open" }] }],
        cohort_seats: [{ data: [{ cohort_id: "c1", status: "confirmed", held_until: past }, { cohort_id: "c1", status: "held", held_until: future }, { cohort_id: "c1", status: "held", held_until: past }] }],
        cohort_waitlist: [{ data: [{ cohort_id: "c1" }, { cohort_id: "c1" }] }],
      }),
    );
    expect(await listCohorts(ME, target)).toEqual([{ id: "c1", name: "March", startsAt: future, seatLimit: 10, status: "open", confirmed: 1, held: 1, waiting: 2 }]);
  });
});
