import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/access", () => ({ activeAccess: vi.fn(() => "") }));
vi.mock("@/lib/data/access", () => ({ renewAccess: vi.fn() }));
vi.mock("@/lib/roles", () => ({ isStaff: vi.fn() }));
vi.mock("@/lib/data/grants", () => ({ grantProduct: vi.fn() }));
vi.mock("@/lib/data/group-buy", () => ({ groupPaymentCleared: vi.fn() }));
vi.mock("@/lib/data/coaching", () => ({ sessionPaid: vi.fn() }));
vi.mock("@/lib/data/coupons", () => ({ recordRedemption: vi.fn() }));
vi.mock("@/lib/email/notify", () => ({ emailGuestAccess: vi.fn(), emailOrderReceipt: vi.fn() }));
vi.mock("@/lib/data/guest", () => ({ accountForGuest: vi.fn(), maskEmail: (e: string) => e }));
vi.mock("@/lib/paystack", () => ({ initializeTransaction: vi.fn() }));
vi.mock("@/lib/email/site", () => ({ siteUrl: () => "https://etivio.test" }));
vi.mock("@/lib/author-link", () => ({ BY_COOKIE: "by", parseAuthorLinks: vi.fn(() => []) }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), after: (fn: () => unknown) => void fn() }));

import { cohortState, cohortsFor, confirmSeats, holdSeats } from "@/lib/cohorts";
import { fulfillOrder, priceItems } from "@/lib/data/checkout";
import { grantProduct } from "@/lib/data/grants";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID = "123e4567-e89b-42d3-a456-426614174000";
const FUTURE = new Date(Date.now() + 7 * 86_400_000).toISOString();
const PAST = new Date(Date.now() - 86_400_000).toISOString();
const mockDb = (db: ReturnType<typeof fakeClient>) => vi.mocked(createAdminClient).mockReturnValue(db as never);

beforeEach(() => vi.mocked(createAdminClient).mockReset());

describe("cohortState", () => {
  const c = (over = {}) => ({ status: "open", startsAt: FUTURE, seatLimit: 10, taken: 4, ...over });
  it("is open with seats left", () => expect(cohortState(c())).toEqual({ seatsLeft: 6, state: "open" }));
  it("is full when every seat is taken", () => expect(cohortState(c({ taken: 10 }))).toEqual({ seatsLeft: 0, state: "full" }));
  it("never reports negative seats", () => expect(cohortState(c({ taken: 12 })).seatsLeft).toBe(0));
  it("is closed once the seller closes it", () => expect(cohortState(c({ status: "closed" })).state).toBe("closed"));
  it("is closed once its start date has passed, even with seats left", () => expect(cohortState(c({ startsAt: PAST }))).toEqual({ seatsLeft: 6, state: "closed" }));
});

describe("cohortsFor", () => {
  it("counts confirmed seats and live holds, but not expired holds", async () => {
    mockDb(
      fakeClient({
        cohorts: [{ data: [{ id: "c1", course_id: UUID, product_id: null, name: "March", starts_at: FUTURE, seat_limit: 3, status: "open" }] }, { data: [] }],
        cohort_seats: [{ data: [{ cohort_id: "c1", status: "confirmed", held_until: PAST }, { cohort_id: "c1", status: "held", held_until: FUTURE }, { cohort_id: "c1", status: "held", held_until: PAST }] }],
      }),
    );
    const found = await cohortsFor([{ type: "course", id: UUID }]);
    expect(found.get(`course:${UUID}`)).toMatchObject({ id: "c1", seatLimit: 3, seatsLeft: 1, state: "open" });
  });
  it("returns nothing, and asks the database nothing, when no item has an intake", async () => {
    const db = fakeClient({ cohorts: [{ data: [] }, { data: [] }] });
    mockDb(db);
    expect((await cohortsFor([{ type: "product", id: UUID }])).size).toBe(0);
    expect(db.did("cohort_seats", "select")).toBe(false);
  });
});

describe("holdSeats", () => {
  const items = [{ type: "course" as const, id: UUID, cohort: { id: "c1" } }, { type: "product" as const, id: "p2", cohort: null }];
  it("holds a seat only for items that are cohort packs", async () => {
    const db = fakeClient({}, { reserve_cohort_seat: { data: "ok" } });
    mockDb(db);
    expect(await holdSeats("o1", items, { email: "a@b.co", userId: "u1" })).toEqual([]);
    expect(db.on("rpc:reserve_cohort_seat")).toHaveLength(1);
    expect(db.argsOf("rpc:reserve_cohort_seat", "args")[0][0]).toMatchObject({ p_cohort: "c1", p_order: "o1", p_email: "a@b.co", p_user: "u1" });
  });
  it("reports a full cohort and gives back the seats the order had taken", async () => {
    const db = fakeClient({}, { reserve_cohort_seat: { data: "full" } });
    mockDb(db);
    expect(await holdSeats("o1", items, { email: "a@b.co", userId: null })).toEqual([{ type: "course", id: UUID }]);
    expect(db.on("rpc:release_cohort_seats")).toHaveLength(1);
  });
  it("does nothing for an order with no cohort items", async () => {
    const db = fakeClient();
    mockDb(db);
    expect(await holdSeats("o1", [{ type: "course", id: UUID }], { email: "a@b.co", userId: null })).toEqual([]);
    expect(db.calls).toHaveLength(0);
  });
});

describe("confirmSeats", () => {
  it("returns the cohorts whose seat was lost", async () => {
    mockDb(fakeClient({}, { confirm_cohort_seats: { data: ["c1"] } }));
    expect(await confirmSeats("o1")).toEqual(["c1"]);
  });
  it("treats an empty or odd answer as nothing lost", async () => {
    mockDb(fakeClient({}, { confirm_cohort_seats: { data: null } }));
    expect(await confirmSeats("o1")).toEqual([]);
  });
});

describe("priceItems with a cohort", () => {
  const course = { id: UUID, slug: "bootcamp", title: "Bootcamp", price_minor: 500_000, currency: "NGN", status: "published", cover_url: null, instructor_id: "t1" };
  const price = async (cohortRow: Record<string, unknown> | null, seats: unknown[] = []) => {
    mockDb(fakeClient({ courses: [{ data: [course] }], cohorts: [{ data: cohortRow ? [cohortRow] : [] }, { data: [] }], cohort_seats: [{ data: seats }] }));
    return (await priceItems([{ type: "course", id: UUID }], null))[0];
  };
  const row = (over = {}) => ({ id: "c1", course_id: UUID, product_id: null, name: "March", starts_at: FUTURE, seat_limit: 2, status: "open", ...over });

  it("shows the seats left and lets an open intake be bought", async () => {
    const item = await price(row(), [{ cohort_id: "c1", status: "confirmed", held_until: PAST }]);
    expect(item.problem).toBeNull();
    expect(item.cohort).toMatchObject({ id: "c1", name: "March", seatsLeft: 1 });
  });
  it("blocks a full intake", async () => expect((await price(row(), [{ cohort_id: "c1", status: "confirmed", held_until: PAST }, { cohort_id: "c1", status: "confirmed", held_until: PAST }])).problem).toBe("full"));
  it("blocks an intake that has started", async () => expect((await price(row({ starts_at: PAST }))).problem).toBe("closed"));
  it("leaves an ordinary course alone", async () => {
    const item = await price(null);
    expect(item.problem).toBeNull();
    expect(item.cohort).toBeNull();
  });
});

describe("fulfillOrder when the last seat was taken before payment arrived", () => {
  const order = { id: "o1", reference: "ETREF1234567890", user_id: "u1", email: "a@b.co", first_name: "A", last_name: "B", total_minor: 800_000, currency: "NGN", status: "pending", group_buy_id: null, wallet_minor: 0, purpose: "cart", coupon_id: null, discount_minor: 0 };
  const tx = { status: "success", reference: "ETREF1234567890", amount: 800_000, currency: "NGN", paid_at: "2026-11-18T10:00:00Z", channel: "bank", customer: { email: "a@b.co" } };
  const payments = [
    { id: "pay-course", course_id: UUID, product_id: null, instructor_id: "t1", amount_minor: 500_000 },
    { id: "pay-book", course_id: null, product_id: "book-1", instructor_id: "t1", amount_minor: 300_000 },
  ];
  const run = (lostCohorts: string[]) => {
    const db = fakeClient(
      { orders: [{ data: order }, { data: { id: "o1" } }, { data: { user_id: "u1" } }], payments: [{ data: payments }], payment_methods: [{ count: 0 }], cohorts: [{ data: [{ course_id: UUID, product_id: null }] }] },
      { confirm_cohort_seats: { data: lostCohorts }, reward_referral: { data: null } },
    );
    mockDb(db);
    return db;
  };

  it("refunds only the lost item to the wallet and still grants the rest", async () => {
    const db = run(["c1"]);
    await fulfillOrder(tx as never);
    expect(db.did("enrollments", "upsert")).toBe(false);
    expect(grantProduct).toHaveBeenCalledTimes(1);
    expect(grantProduct).toHaveBeenCalledWith("u1", "book-1", "pay-book");
    expect(db.argsOf("wallet_transactions", "insert")[0][0]).toMatchObject({ user_id: "u1", amount_minor: 500_000, kind: "seat_refund", order_id: "o1" });
    expect(db.argsOf("payments", "update").some(([row]) => (row as { status?: string }).status === "refunded")).toBe(true);
  });

  it("grants everything and refunds nothing when every seat was confirmed", async () => {
    vi.mocked(grantProduct).mockClear();
    const db = run([]);
    await fulfillOrder(tx as never);
    expect(db.did("enrollments", "upsert")).toBe(true);
    expect(grantProduct).toHaveBeenCalledTimes(1);
    expect(db.did("wallet_transactions", "insert")).toBe(false);
  });
});
