import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeClient } from "../helpers/fake-supabase";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/data/access", () => ({ renewAccess: vi.fn() }));
vi.mock("@/lib/data/guest", () => ({ accountIdByEmail: vi.fn() }));
vi.mock("@/lib/email/notify", () => ({ emailEnrolled: vi.fn() }));
vi.mock("@/lib/email/send", () => ({ sendBatch: vi.fn(), siteUrl: () => "https://etivio.co" }));

import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateCoupon, type CouponRow } from "@/lib/data/coupons";
import { parseInviteList } from "@/lib/data/course-invites";
import type { PricedItem } from "@/lib/data/checkout";

const item = (id: string, sellerId: string, priceMinor = 10_000): PricedItem => ({
  type: "course",
  id,
  slug: id,
  title: id,
  kind: "course",
  priceMinor,
  currency: "NGN",
  coverUrl: null,
  sellerId,
  href: `/courses/${id}`,
  releaseAt: null,
  problem: null,
});

const coupon = (over: Partial<CouponRow> = {}): CouponRow => ({
  id: "c1",
  code: "CLASS20",
  description: null,
  kind: "percent",
  value: 20,
  currency: "NGN",
  applies_to: "all",
  course_ids: [],
  product_ids: [],
  emails: [],
  max_uses: null,
  per_person: null,
  min_order_minor: 0,
  starts_at: null,
  ends_at: null,
  active: true,
  owner_id: null,
  ...over,
});

const useCoupon = (c: CouponRow) => vi.mocked(createAdminClient).mockReturnValue(fakeClient({ coupons: [{ data: c }], coupon_redemptions: [{ data: [] }] }) as never);

describe("tutor coupons", () => {
  beforeEach(() => vi.mocked(createAdminClient).mockReset());

  it("only discounts the owning tutor's items", async () => {
    useCoupon(coupon({ owner_id: "tutor-a" }));
    const r = await evaluateCoupon("class20", [item("mine", "tutor-a"), item("theirs", "tutor-b")], { userId: null, email: null });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.discounts).toEqual([2_000, 0]);
  });

  it("is refused when the cart has none of the tutor's items", async () => {
    useCoupon(coupon({ owner_id: "tutor-a" }));
    const r = await evaluateCoupon("CLASS20", [item("theirs", "tutor-b")], { userId: null, email: null });
    expect(r).toEqual({ ok: false, error: "This coupon doesn't apply to anything in your cart." });
  });

  it("leaves Etivio's own coupons working on everyone's items", async () => {
    useCoupon(coupon());
    const r = await evaluateCoupon("CLASS20", [item("a", "tutor-a"), item("b", "tutor-b")], { userId: null, email: null });
    expect(r.ok && r.discounts).toEqual([2_000, 2_000]);
  });
});

describe("parseInviteList", () => {
  it("reads emails with or without names, in either order, and drops duplicates and headers", () => {
    const { entries, bad } = parseInviteList(
      ["name,email,phone", "ada@example.com", "Tunde Bello, Tunde@Example.com, 08031234567", "chioma@example.com, Chioma Eze", "\tnot an email", "ADA@example.com"].join("\n"),
    );
    expect(entries).toEqual([
      { email: "ada@example.com", name: null },
      { email: "tunde@example.com", name: "Tunde Bello" },
      { email: "chioma@example.com", name: "Chioma Eze" },
    ]);
    expect(bad).toEqual(["not an email"]);
  });

  it("reads 'Name <email>' from a mail client", () => {
    expect(parseInviteList('"Ngozi Okeke" <ngozi@example.com>').entries).toEqual([{ email: "ngozi@example.com", name: "Ngozi Okeke" }]);
  });
});
