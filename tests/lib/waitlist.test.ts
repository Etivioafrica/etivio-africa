import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/email/notify", () => ({ emailSeatOpen: vi.fn(async () => true) }));

import { emailSeatOpen } from "@/lib/email/notify";
import { OFFER_HOURS, nextInLine, sendWaitlistOffers } from "@/lib/data/waitlist";
import { createAdminClient } from "@/lib/supabase/admin";

const H = 3_600_000;
const NOW = Date.parse("2026-12-01T10:00:00Z");
const row = (id: string, user: string | null, ago: number, notifiedAgoHours: number | null = null) => ({
  id,
  user_id: user,
  created_at: new Date(NOW - ago).toISOString(),
  notified_at: notifiedAgoHours === null ? null : new Date(NOW - notifiedAgoHours * H).toISOString(),
});

describe("nextInLine", () => {
  const line = [row("w1", "u1", 5 * H), row("w2", "u2", 4 * H), row("w3", "u3", 3 * H)];
  it("offers as many seats as are free, oldest first", () => expect(nextInLine(line, 2, new Set(), NOW).map((r) => r.id)).toEqual(["w1", "w2"]));
  it("offers nothing when no seat is free", () => expect(nextInLine(line, 0, new Set(), NOW)).toEqual([]));
  it("counts an offer made within the window against the free seats", () => {
    const l = [row("w1", "u1", 5 * H, 2), row("w2", "u2", 4 * H), row("w3", "u3", 3 * H)];
    expect(nextInLine(l, 1, new Set(), NOW)).toEqual([]);
    expect(nextInLine(l, 2, new Set(), NOW).map((r) => r.id)).toEqual(["w2"]);
  });
  it("moves on once an offer has run out its window, and never offers the same person twice", () => {
    const l = [row("w1", "u1", 5 * H, OFFER_HOURS + 1), row("w2", "u2", 4 * H)];
    expect(nextInLine(l, 1, new Set(), NOW).map((r) => r.id)).toEqual(["w2"]);
  });
  it("skips people who already hold a seat", () => expect(nextInLine(line, 2, new Set(["u1"]), NOW).map((r) => r.id)).toEqual(["w2", "w3"]));
  it("skips entries with no account", () => expect(nextInLine([row("w1", null, H), row("w2", "u2", H)], 2, new Set(), NOW).map((r) => r.id)).toEqual(["w2"]));
});

describe("sendWaitlistOffers", () => {
  const future = new Date(Date.now() + 5 * 86_400_000).toISOString();
  const cohort = { id: "c1", name: "March", starts_at: future, seat_limit: 10, course_id: "course-1", product_id: null };
  const waiting = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `w${i + 1}`, cohort_id: "c1", user_id: `u${i + 1}`, created_at: new Date(Date.now() - (n - i) * H).toISOString(), notified_at: null }));
  const setup = (taken: number, wait = waiting(3), claim: unknown = [{ id: "x" }]) => {
    const db = fakeClient(
      { cohort_waitlist: [{ data: wait }, { data: claim }], cohorts: [{ data: [cohort] }], cohort_seats: [{ data: [] }], courses: [{ data: { title: "Bootcamp", slug: "bootcamp" } }], notifications: [{ data: null }] },
      { cohort_seats_taken: { data: taken } },
    );
    vi.mocked(createAdminClient).mockReturnValue(db as never);
    return db;
  };
  beforeEach(() => {
    vi.mocked(createAdminClient).mockReset();
    vi.mocked(emailSeatOpen).mockClear();
  });

  it("offers each free seat to the next person and tells them in the app and by email", async () => {
    const db = setup(8); // 2 seats free
    expect(await sendWaitlistOffers()).toBe(2);
    expect(emailSeatOpen).toHaveBeenCalledTimes(2);
    expect(vi.mocked(emailSeatOpen).mock.calls.map((c) => c[0])).toEqual(["u1", "u2"]);
    expect(db.argsOf("notifications", "insert")).toHaveLength(2);
    expect(db.argsOf("notifications", "insert")[0][0]).toMatchObject({ user_id: "u1", kind: "waitlist_seat_open", href: "/courses/bootcamp" });
  });
  it("offers nothing while the intake is full", async () => {
    setup(10);
    expect(await sendWaitlistOffers()).toBe(0);
    expect(emailSeatOpen).not.toHaveBeenCalled();
  });
  it("doesn't offer a seat someone else just claimed (an overlapping run got there first)", async () => {
    setup(8, waiting(3), []);
    expect(await sendWaitlistOffers()).toBe(0);
    expect(emailSeatOpen).not.toHaveBeenCalled();
  });
  it("does nothing when nobody is waiting", async () => {
    vi.mocked(createAdminClient).mockReturnValue(fakeClient({ cohort_waitlist: [{ data: [] }] }) as never);
    expect(await sendWaitlistOffers()).toBe(0);
  });
});
